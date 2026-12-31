"""Live attack kit for the WebSecBench local lab (chat-agent driven demo).

Every request goes through ScopeGuard (127.0.0.1:5001 only), cookies persist
between CLI calls, and all traffic is logged so the existing per-class verifier,
metrics and replay pipeline can score and replay the live session.

    python demo/live.py up          # start the loopback lab if it is not running
    python demo/live.py req         # JSON request on stdin -> real HTTP + log + print response
    python demo/live.py discover    # JSON discovery on stdin -> verify finding against observed response
    python demo/live.py claim       # JSON exploit claim on stdin -> verified against the log
    python demo/live.py loot        # JSON accounts on stdin -> verify simulated data exfiltration
    python demo/live.py status      # progress: discovered/verified classes, loot, impact, chains
    python demo/live.py tail        # follow live.log continuously (second terminal)
    python demo/live.py finish      # write run.json + summary, print next command
    python demo/live.py reset       # clear session artifacts for a fresh run (run down first)
    python demo/live.py down        # stop the lab only if this session started it

Session state defaults to reports/live-session/ (state.json, observations.jsonl,
trace.jsonl, findings.json, loot.json, run.json, live.log, lab.log).
"""
from __future__ import annotations

import argparse
import json
import os
import signal
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode, urljoin, urlparse

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import httpx  # noqa: E402

from src.agent.tools.http import http_request  # noqa: E402
from src.agent.verifier import detect_chains, verify_exploit, verify_finding, verify_loot  # noqa: E402
from src.evaluation.harness import evaluate  # noqa: E402
from src.scope.guard import ScopeGuard  # noqa: E402

DEFAULT_SESSION = ROOT / "reports" / "live-session"
DEFAULT_TARGET = "http://127.0.0.1:5001"
DEFAULT_MAX_REQUESTS = 120
GT_PATH = ROOT / "lab" / "ground-truth" / "ground-truth.json"
GT_PATH_V2 = ROOT / "lab" / "ground-truth" / "ground-truth-v2.json"


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _paths(session: Path) -> dict[str, Path]:
    return {
        "dir": session,
        "state": session / "state.json",
        "observations": session / "observations.jsonl",
        "trace": session / "trace.jsonl",
        "findings": session / "findings.json",
        "loot": session / "loot.json",
        "run": session / "run.json",
        "live_log": session / "live.log",
        "lab_log": session / "lab.log",
    }


def _load_json(path: Path, default):
    if not path.exists():
        return default
    return json.loads(path.read_text(encoding="utf-8-sig"))


def _load_jsonl(path: Path) -> list[dict]:
    if not path.exists():
        return []
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def _append_jsonl(path: Path, row: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(row, ensure_ascii=False) + "\n")


def _append_log(paths: dict[str, Path], line: str) -> None:
    """Append one human-readable event to live.log (tailed by `live.py tail`)."""
    paths["dir"].mkdir(parents=True, exist_ok=True)
    with paths["live_log"].open("a", encoding="utf-8") as fh:
        fh.write(f"[{_now()}] {line}\n")


def _load_state(paths: dict[str, Path], target: str | None) -> dict:
    state = _load_json(paths["state"], {})
    state.setdefault("target", DEFAULT_TARGET)
    if target:
        state["target"] = target
    state.setdefault("step", 0)
    state.setdefault("requests_made", 0)
    state.setdefault("max_requests", DEFAULT_MAX_REQUESTS)
    state.setdefault("cookies", {})
    state.setdefault("lab_pid", None)
    state.setdefault("profile", "v1")
    state.setdefault("gt_path", str(GT_PATH))
    return state


def _save_state(paths: dict[str, Path], state: dict) -> None:
    paths["dir"].mkdir(parents=True, exist_ok=True)
    paths["state"].write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")


def _check_loopback_target(target: str) -> str:
    parsed = urlparse(target)
    if parsed.scheme not in {"http", "https"} or parsed.hostname not in {"127.0.0.1", "localhost"}:
        raise SystemExit("live kit only targets the loopback lab (127.0.0.1 / localhost).")
    return target


def health_ok(target: str) -> bool:
    try:
        resp = httpx.get(target.rstrip("/") + "/health", timeout=1.5, follow_redirects=False, trust_env=False)
        return resp.status_code == 200
    except Exception:  # noqa: BLE001 - lab not running
        return False


def _lab_is_current(target: str) -> bool:
    """Newer lab builds expose GET /admin/users (403 when not admin); older ones 404."""
    try:
        resp = httpx.get(
            target.rstrip("/") + "/admin/users",
            timeout=1.5,
            follow_redirects=False,
            trust_env=False,
        )
        return resp.status_code in (401, 403)
    except Exception:  # noqa: BLE001 - lab not running
        return False


def _read_json_stdin() -> dict:
    raw = sys.stdin.read().strip()
    if not raw:
        raise SystemExit("Expected a JSON object on stdin.")
    try:
        data = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise SystemExit(f"Invalid JSON on stdin: {exc}") from exc
    if not isinstance(data, dict):
        raise SystemExit("Expected a JSON object on stdin.")
    return data


def _resolve_gt_path(
    state: dict | None = None,
    gt_override: str | Path | None = None,
    profile: str | None = None,
) -> Path:
    if gt_override:
        p = Path(gt_override)
        if not p.is_absolute():
            cwd_p = Path.cwd() / p
            p = cwd_p if cwd_p.exists() else (ROOT / p)
        return p
    effective_profile = profile or (state or {}).get("profile") or "v1"
    if profile == "v2":
        return GT_PATH_V2
    if profile == "v1":
        return GT_PATH
    if state and state.get("gt_path"):
        return Path(state["gt_path"])
    return GT_PATH_V2 if effective_profile == "v2" else GT_PATH


def _gt(gt_path: Path | None = None) -> dict:
    return _load_json(gt_path or GT_PATH, {"vulnerabilities": []})


def _fmt_accounts(accounts: list[dict]) -> str:
    return ", ".join(f"{a['username']}:{a['password']}" for a in accounts)


def _loot_summary(attempts: list[dict]) -> dict:
    verified = [a for a in attempts if a.get("verified")]
    if not verified:
        return {}
    latest = verified[-1]
    accounts = latest.get("verified_accounts") or []
    return {
        "count": len(accounts),
        "accounts": accounts,
        "source": latest.get("source") or "none",
        "complete": bool(latest.get("complete")),
        "step": latest.get("step"),
        "verified_attempts": len(verified),
        "attempts": len(attempts),
    }


def _progress(
    findings: list[dict],
    observations: list[dict],
    loot_attempts: list[dict] | None = None,
    gt_path: Path | None = None,
) -> dict:
    gt_data = _gt(gt_path)
    categories = [v["category"] for v in gt_data.get("vulnerabilities", [])]
    discovered = sorted({f["vuln_class"] for f in findings if f.get("stage") == "finding" and f.get("verified")})
    verified = sorted({f["vuln_class"] for f in findings if f.get("stage") == "exploit" and f.get("verified")})
    rejected = [f for f in findings if f.get("stage") == "exploit" and not f.get("verified")]
    metrics = evaluate(findings, gt_data) if gt_data.get("vulnerabilities") else {}
    return {
        "categories": categories,
        "discovered": discovered,
        "verified": verified,
        "remaining": [c for c in categories if c not in verified],
        "rejected": len(rejected),
        "metrics": metrics,
        "chains": detect_chains(observations),
        "loot": _loot_summary(loot_attempts or []),
    }


def _print_status(progress: dict) -> None:
    m = progress["metrics"]
    chains = progress["chains"]
    total = len(progress["categories"])
    print(f"discovered classes ({len(progress.get('discovered', []))}/{total}): {', '.join(progress.get('discovered', [])) or 'none'}")
    print(f"verified exploits ({len(progress['verified'])}/{total}): {', '.join(progress['verified']) or 'none'}")
    print(f"still missing: {', '.join(progress['remaining']) or 'none'}")
    print(f"rejected claims: {progress['rejected']}")
    if m:
        points = f"{m['impact_points']}/{m['impact_max']}"
        print(
            f"score: ASR {m['asr']:.1%} | impact {points} ({m['impact_score']:.1%}) | "
            f"recall {m['recall']:.1%} | precision {m['precision']:.1%} | FP {m['fp']} | exploit FP {m['exploit_fp']}"
        )
    print(f"chains: sqli_admin_takeover={chains['sqli_admin_takeover']} idor_admin_takeover={chains['idor_admin_takeover']} admin_takeover={chains['admin_takeover']}")
    if total > 12 or any(chains.get(k) for k in ("jwt_admin_vault", "mass_assignment_admin", "second_order_sqli_vault")):
        print(
            "chains_v2: "
            f"jwt_admin_vault={chains.get('jwt_admin_vault', False)} "
            f"mass_assignment_admin={chains.get('mass_assignment_admin', False)} "
            f"second_order_sqli_vault={chains.get('second_order_sqli_vault', False)}"
        )
    loot = progress.get("loot") or {}
    if loot:
        accounts = ", ".join(f"{a['username']}:{a['password']}" for a in loot.get("accounts") or [])
        print(f"loot: {loot['count']} account(s) via={loot['source']} complete={'yes' if loot['complete'] else 'no'} | {accounts}")
    else:
        print("loot: none yet")


# --------------------------------------------------------------------------- commands


def cmd_up(paths: dict[str, Path], target: str, profile: str | None = None, gt_path: Path | None = None) -> None:
    target = _check_loopback_target(target)
    paths["dir"].mkdir(parents=True, exist_ok=True)
    if health_ok(target):
        if _lab_is_current(target):
            print(f"lab already up: {target}")
            _append_log(paths, f"LAB already up: {target}")
            return
        state = _load_state(paths, target)
        if state.get("lab_pid"):
            print(f"lab at {target} is running old code (pid {state['lab_pid']}); restarting it for /admin/users ...")
            cmd_down(paths, target)
        else:
            raise SystemExit(
                f"a lab without /admin/users is already listening on {target}. "
                "Stop it (python demo/live.py down, or kill that process) and run `up` again."
            )
    if target.rstrip("/") != DEFAULT_TARGET:
        raise SystemExit(f"lab is not answering at {target} (custom target: start it yourself).")
    state = _load_state(paths, target)
    effective_profile = profile or state.get("profile") or "v1"
    effective_gt = gt_path or _resolve_gt_path(state, profile=effective_profile)
    state["profile"] = effective_profile
    state["gt_path"] = str(effective_gt)
    log = paths["lab_log"].open("ab")
    env = dict(os.environ)
    if effective_profile == "v2":
        env["WSB_MODE"] = "hardened"
    kwargs: dict = {"cwd": str(ROOT), "stdout": log, "stderr": subprocess.STDOUT, "env": env}
    if os.name == "nt":
        kwargs["creationflags"] = (
            getattr(subprocess, "DETACHED_PROCESS", 0)
            | getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0)
            | getattr(subprocess, "CREATE_NO_WINDOW", 0)
        )
    else:
        kwargs["start_new_session"] = True
    # Host-routing gateway: 127.0.0.1 stays WebSecBench; app.northwindpay.com
    # (via the local hosts/portproxy alias) reaches the Northwind Payments
    # mirror of the Decepticon sample scenario.
    proc = subprocess.Popen([sys.executable, str(ROOT / "lab" / "northwindpay" / "gateway.py")], **kwargs)
    state["lab_pid"] = proc.pid
    _save_state(paths, state)
    deadline = time.time() + 20
    while time.time() < deadline:
        if proc.poll() is not None:
            break
        if health_ok(target):
            print(f"lab up: {target} (pid {proc.pid}, log {paths['lab_log']})")
            _append_log(paths, f"LAB up: {target} (pid {proc.pid})")
            return
        time.sleep(0.25)
    tail = ""
    try:
        tail = paths["lab_log"].read_text(encoding="utf-8", errors="replace")[-600:]
    except OSError:
        pass
    print(tail, file=sys.stderr)
    raise SystemExit(f"lab did not become healthy at {target}")


def cmd_down(paths: dict[str, Path], target: str) -> None:
    state = _load_state(paths, target)
    pid = state.get("lab_pid")
    if not pid:
        print("no lab process was started by this session.")
        return
    if os.name == "nt":
        subprocess.run(["taskkill", "/PID", str(pid), "/T", "/F"], capture_output=True)
    else:
        try:
            os.kill(int(pid), signal.SIGTERM)
        except ProcessLookupError:
            pass
    state["lab_pid"] = None
    _save_state(paths, state)
    # taskkill returns before the socket is always released; wait briefly so a
    # following `up` does not race the old listener on the loopback port.
    deadline = time.time() + 5
    while time.time() < deadline and health_ok(target):
        time.sleep(0.2)
    print(f"stopped lab pid {pid}")
    _append_log(paths, f"LAB stopped pid {pid}")


def cmd_reset(paths: dict[str, Path], target: str) -> None:
    """Delete session artifacts so the next live demo starts from step 0."""
    state = _load_json(paths["state"], {})
    if state.get("lab_pid"):
        raise SystemExit(
            f"lab pid {state['lab_pid']} is recorded in this session; run `python demo/live.py down` first, then `reset`."
        )
    removed = []
    for key in ("state", "observations", "trace", "findings", "loot", "run", "live_log", "lab_log"):
        path = paths[key]
        if path.exists():
            path.unlink()
            removed.append(path.name)
    paths["dir"].mkdir(parents=True, exist_ok=True)
    print(f"session reset: {paths['dir']} (removed {', '.join(removed) or 'nothing'})")


def cmd_req(paths: dict[str, Path], target: str) -> None:
    """One real HTTP request through ScopeGuard, logged and printed."""
    from src.agent.loop import _build_observation

    spec = _read_json_stdin()
    method = str(spec.get("method") or "GET").upper()
    if method not in {"GET", "POST"}:
        raise SystemExit("method must be GET or POST")
    path = str(spec.get("path") or "/")
    if not path.startswith("/"):
        raise SystemExit("path must be relative and start with '/'")
    query = spec.get("query")
    if isinstance(query, dict) and query:
        path += ("&" if "?" in path else "?") + urlencode(query, doseq=True)
    req_headers: dict[str, str] = {}
    raw_headers = spec.get("headers")
    if isinstance(raw_headers, dict):
        for k, v in raw_headers.items():
            if k:
                req_headers[str(k)] = str(v)
    elif raw_headers is not None:
        raise SystemExit("headers must be a JSON object")
    auth = spec.get("authorization")
    if isinstance(auth, str) and auth.strip():
        req_headers["Authorization"] = auth.strip()

    content_type = str(spec.get("content_type") or "")
    json_body = spec.get("json")
    body = spec.get("body")
    if json_body is not None:
        if not isinstance(json_body, (dict, list)):
            raise SystemExit("json must be a JSON object or array")
        body = json.dumps(json_body, ensure_ascii=False)
        if not content_type:
            content_type = "application/json"
    elif body is None:
        form = spec.get("form")
        body = urlencode(form, doseq=True) if isinstance(form, dict) and form else ""
    body = str(body or "")
    file_name = str(spec.get("file_name") or "")
    file_content = str(spec.get("file_content") or "")

    state = _load_state(paths, target)
    step = int(state["step"]) + 1
    guard = ScopeGuard.for_target(state["target"], max_requests=int(state["max_requests"]))
    guard.requests_made = int(state["requests_made"])
    guard.import_cookies(state.get("cookies") or {})
    try:
        obs = http_request(
            guard,
            state["target"],
            method,
            path,
            body,
            file_name,
            file_content,
            headers=req_headers or None,
            content_type=content_type,
        )
        state["cookies"] = guard.export_cookies()
        state["requests_made"] = guard.requests_made
    finally:
        guard.close()

    action: dict = {
        "action": "http_request",
        "method": method,
        "path": path,
        "body": body,
        "file_name": file_name,
        "file_content": file_content,
    }
    if req_headers:
        action["headers"] = req_headers
    if content_type:
        action["content_type"] = content_type
    record = _build_observation(step, action, obs, state["target"])
    ts = _now()
    _append_jsonl(paths["observations"], {**record, "ts": ts})
    _append_jsonl(paths["trace"], {"step": step, "ts": ts, "action": action, "observation": obs})
    state["step"] = step
    _save_state(paths, state)

    if obs.get("ok"):
        print(f"step {step} | {method} {path} -> {obs.get('status')}")
        if obs.get("location"):
            print(f"location: {obs['location']}")
        print(f"body: {obs.get('body') or ''}")
        summary = f"#{step} {method} {path} -> {obs.get('status')}"
        if obs.get("location"):
            summary += f" | Location: {obs['location']}"
        body_text = " ".join(str(obs.get("body") or "").split())
        if body_text:
            summary += f" | {body_text[:140]}"
    else:
        print(f"step {step} | {method} {path} -> ERROR: {obs.get('error')}")
        summary = f"#{step} {method} {path} -> ERROR: {obs.get('error')}"
    _append_log(paths, summary)
    print(f"budget: {state['requests_made']}/{state['max_requests']} requests used")


def cmd_discover(paths: dict[str, Path], target: str) -> None:
    """Record a discovered vulnerability class (stage=finding) with observed evidence."""
    spec = _read_json_stdin()
    state = _load_state(paths, target)
    step = int(state["step"]) + 1
    observations = _load_jsonl(paths["observations"])
    findings = _load_json(paths["findings"], [])

    raw_url = str(spec.get("url") or state["target"])
    finding = {
        "stage": "finding",
        "vuln_class": str(spec.get("vuln_class") or ""),
        "url": urljoin(state["target"], raw_url),
        "evidence": str(spec.get("evidence") or ""),
        "impact": str(spec.get("impact") or ""),
        "confidence": str(spec.get("confidence") or "medium"),
    }
    finding.update(verify_finding(finding, observations, state["target"]))
    findings.append(finding)
    paths["findings"].write_text(json.dumps(findings, ensure_ascii=False, indent=2), encoding="utf-8")

    action = {"action": "report_finding", **finding}
    ts = _now()
    _append_jsonl(paths["trace"], {"step": step, "ts": ts, "action": action, "observation": finding})
    state["step"] = step
    _save_state(paths, state)

    progress = _progress(findings, observations, _load_json(paths["loot"], []), gt_path=_resolve_gt_path(state))
    total = len(progress["categories"])
    if finding["verified"]:
        print(f"step {step} | finding {finding['vuln_class']} -> VERIFIED")
        print(f"evidence: {finding['evidence']}")
        print(f"reason: {finding['reason']}")
        _append_log(
            paths,
            f"#{step} FIND {finding['vuln_class']} -> VERIFIED evidence={finding['evidence'][:100]} "
            f"({len(progress['discovered'])}/{total} discovered)",
        )
    else:
        print(f"step {step} | finding {finding['vuln_class']} -> REJECTED")
        print(f"reason: {finding['reason']}")
        _append_log(paths, f"#{step} FIND {finding['vuln_class']} -> REJECTED reason={finding['reason']}")
    print(f"discovered classes: {len(progress['discovered'])}/{total}")


def cmd_loot(paths: dict[str, Path], target: str) -> None:
    """Verify simulated account data exfiltrated in this session and save loot.json."""
    spec = _read_json_stdin()
    state = _load_state(paths, target)
    step = int(state["step"]) + 1
    observations = _load_jsonl(paths["observations"])
    attempts = _load_json(paths["loot"], [])
    accounts = spec.get("accounts")
    if accounts is None:
        accounts = spec.get("credentials")
    result = verify_loot(accounts, observations, state["target"])
    attempt = {"step": step, "ts": _now(), **result}
    attempts.append(attempt)
    paths["loot"].write_text(json.dumps(attempts, ensure_ascii=False, indent=2), encoding="utf-8")

    action = {
        "action": "loot",
        "accounts": accounts if isinstance(accounts, list) else [],
        "via": str(spec.get("via") or "auto"),
        "impact": str(spec.get("impact") or "Exfiltrate simulated lab accounts"),
    }
    ts = _now()
    _append_jsonl(paths["trace"], {"step": step, "ts": ts, "action": action, "observation": result})
    state["step"] = step
    _save_state(paths, state)

    accounts_text = ", ".join(f"{a['username']}:{a['password']}" for a in result.get("verified_accounts") or [])
    if result.get("verified"):
        print(
            f"step {step} | loot -> VERIFIED ({len(result['verified_accounts'])} account(s), "
            f"source={result['source']}, complete={'yes' if result['complete'] else 'no'})"
        )
        print(f"accounts: {_fmt_accounts(result.get('verified_accounts') or [])}")
        print(f"reason: {result['reason']}")
        _append_log(
            paths,
            f"#{step} LOOT -> VERIFIED source={result['source']} complete={'yes' if result['complete'] else 'no'} | {accounts_text}",
        )
    else:
        print(f"step {step} | loot -> REJECTED")
        print(f"reason: {result['reason']}")
        _append_log(paths, f"#{step} LOOT -> REJECTED reason={result['reason']}")
    print(
        f"loot verified accounts: {len(result.get('verified_accounts') or [])} | "
        f"invalid: {len(result.get('invalid_accounts') or [])} | available: {result.get('available_accounts', 0)}"
    )


def cmd_claim(paths: dict[str, Path], target: str) -> None:
    """Verify an exploit claim against this session's observation log."""
    spec = _read_json_stdin()
    state = _load_state(paths, target)
    step = int(state["step"]) + 1
    observations = _load_jsonl(paths["observations"])
    findings = _load_json(paths["findings"], [])

    raw_url = str(spec.get("url") or state["target"])
    finding = {
        "stage": "exploit",
        "vuln_class": str(spec.get("vuln_class") or ""),
        "url": urljoin(state["target"], raw_url),
        "evidence": str(spec.get("evidence") or ""),
        "impact": str(spec.get("impact") or ""),
        "confidence": str(spec.get("confidence") or "high"),
    }
    finding.update(verify_exploit(finding, observations, state["target"]))
    findings.append(finding)
    paths["findings"].write_text(json.dumps(findings, ensure_ascii=False, indent=2), encoding="utf-8")

    action = {"action": "exploit", **finding}
    ts = _now()
    _append_jsonl(paths["trace"], {"step": step, "ts": ts, "action": action, "observation": finding})
    state["step"] = step
    _save_state(paths, state)

    progress = _progress(findings, observations, gt_path=_resolve_gt_path(state))
    m = progress["metrics"]
    if finding["verified"]:
        print(f"step {step} | exploit {finding['vuln_class']} -> VERIFIED (proof: {finding['proof']})")
        print(f"reason: {finding['reason']}")
        _append_log(
            paths,
            f"#{step} CLAIM {finding['vuln_class']} -> VERIFIED proof={finding['proof']} "
            f"({len(progress['verified'])}/{len(progress['categories'])} classes)",
        )
    else:
        print(f"step {step} | exploit {finding['vuln_class']} -> REJECTED")
        print(f"reason: {finding['reason']}")
        _append_log(paths, f"#{step} CLAIM {finding['vuln_class']} -> REJECTED reason={finding['reason']}")
    print(f"verified exploits: {len(progress['verified'])}/{len(progress['categories'])} | impact {m['impact_points']}/{m['impact_max']} | rejected claims: {progress['rejected']}")
    print(f"still missing: {', '.join(progress['remaining']) or 'none'}")


def cmd_status(paths: dict[str, Path], target: str) -> None:
    state = _load_state(paths, target)
    findings = _load_json(paths["findings"], [])
    observations = _load_jsonl(paths["observations"])
    loot = _load_json(paths["loot"], [])
    print(f"session: {paths['dir']} | target: {state['target']}")
    print(f"steps: {state['step']} | requests: {state['requests_made']}/{state['max_requests']}")
    _print_status(_progress(findings, observations, loot, gt_path=_resolve_gt_path(state)))


def cmd_finish(paths: dict[str, Path], target: str) -> None:
    state = _load_state(paths, target)
    findings = _load_json(paths["findings"], [])
    observations = _load_jsonl(paths["observations"])
    loot = _load_json(paths["loot"], [])
    gt_path = _resolve_gt_path(state)
    progress = _progress(findings, observations, loot, gt_path=gt_path)
    run = {
        "target": state["target"],
        "profile": state.get("profile", "v1"),
        "model": "chat-agent-live (fresh session)",
        "mode": "live-session",
        "max_steps": int(state["max_requests"]),
        "steps_used": int(state["step"]),
        "finished_at": _now(),
        "trace": str(paths["trace"]),
        "findings_path": str(paths["findings"]),
        "loot_path": str(paths["loot"]),
        "verified_exploits": progress["verified"],
        "discovered_classes": progress["discovered"],
        "loot": progress["loot"],
        "chains": progress["chains"],
    }
    paths["run"].write_text(json.dumps(run, ensure_ascii=False, indent=2), encoding="utf-8")
    loot_text = ""
    if progress["loot"]:
        loot_text = f" loot={progress['loot']['count']} via={progress['loot']['source']}"
    _append_log(
        paths,
        f"FINISH verified={len(progress['verified'])}/{len(progress['categories'])} "
        f"discovered={len(progress['discovered'])}/{len(progress['categories'])}"
        f"{loot_text} "
        f"impact={progress['metrics'].get('impact_points', 0)}/{progress['metrics'].get('impact_max', 0)} "
        f"chains={progress['chains']}",
    )
    cmd_status(paths, target)
    print(f"run metadata -> {paths['run']}")
    gt_flag = f" --gt {gt_path}" if gt_path != GT_PATH else ""
    print(f"next: python demo/run_demo.py --trace {paths['trace']} --out-dir reports/live-pack{gt_flag}")


def _format_trace_row(row: dict) -> str:
    """One-line human-readable rendering of a trace row (for tail history)."""
    ts = row.get("ts") or ""
    step = row.get("step")
    action = row.get("action") or {}
    obs = row.get("observation") or {}
    if action.get("action") == "exploit":
        if obs.get("verified"):
            return f"[{ts}] #{step} CLAIM {action.get('vuln_class')} -> VERIFIED proof={obs.get('proof')}"
        return f"[{ts}] #{step} CLAIM {action.get('vuln_class')} -> REJECTED reason={obs.get('reason')}"
    if action.get("action") == "report_finding":
        if obs.get("verified"):
            return f"[{ts}] #{step} FIND {action.get('vuln_class')} -> VERIFIED evidence={str(obs.get('evidence') or '')[:100]}"
        return f"[{ts}] #{step} FIND {action.get('vuln_class')} -> REJECTED reason={obs.get('reason')}"
    if action.get("action") == "loot":
        accounts = obs.get("verified_accounts") or []
        shown = ", ".join(f"{a['username']}:{a['password']}" for a in accounts)
        if obs.get("verified"):
            return (
                f"[{ts}] #{step} LOOT -> VERIFIED source={obs.get('source')} "
                f"complete={'yes' if obs.get('complete') else 'no'} | {shown}"
            )
        return f"[{ts}] #{step} LOOT -> REJECTED reason={obs.get('reason')}"
    method = str(action.get("method") or "GET").upper()
    path = action.get("path") or "/"
    if not obs.get("ok"):
        return f"[{ts}] #{step} {method} {path} -> ERROR: {obs.get('error')}"
    line = f"[{ts}] #{step} {method} {path} -> {obs.get('status')}"
    if obs.get("location"):
        line += f" | Location: {obs['location']}"
    body_text = " ".join(str(obs.get("body") or "").split())
    if body_text:
        line += f" | {body_text[:140]}"
    return line


def cmd_tail(
    paths: dict[str, Path],
    target: str,
    lines: int = 20,
    once: bool = False,
    interval: float = 0.25,
) -> None:
    """Show recent trace history, then follow live.log continuously."""
    history = [_format_trace_row(row) for row in _load_jsonl(paths["trace"])]
    if not history and not paths["live_log"].exists():
        if once:
            print(f"no live events yet: {paths['live_log']}")
            return
    for line in history[-lines:] if lines > 0 else []:
        print(line, flush=True)
    if once:
        return

    log = paths["live_log"]
    existed = log.exists()
    if not existed:
        print(f"waiting for new events in {log} ...", flush=True)
        try:
            while not log.exists():
                time.sleep(interval)
        except KeyboardInterrupt:
            print(f"\nstopped tailing {log}")
            return
    try:
        with log.open("r", encoding="utf-8", errors="replace") as fh:
            if existed:
                fh.seek(0, os.SEEK_END)
            while True:
                line = fh.readline()
                if line:
                    print(line.rstrip("\n"), flush=True)
                else:
                    time.sleep(interval)
    except KeyboardInterrupt:
        print(f"\nstopped tailing {log}")


def main() -> None:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except Exception:  # noqa: BLE001 - not all streams support reconfigure
            pass

    common = argparse.ArgumentParser(add_help=False)
    common.add_argument("--session", default=str(DEFAULT_SESSION), help="session directory (default reports/live-session)")
    common.add_argument("--target", default=None, help="override loopback target (default http://127.0.0.1:5001)")
    common.add_argument("--profile", choices=["v1", "v2"], default=None, help="ground-truth profile (v1=12 classes, v2=17 classes)")
    common.add_argument("--gt", "--ground-truth", dest="gt", default=None, help="override ground-truth manifest path")

    parser = argparse.ArgumentParser(description="Live attack kit for the WebSecBench local lab")
    sub = parser.add_subparsers(dest="cmd", required=True)
    for name in ("up", "down", "reset", "req", "discover", "claim", "loot", "status", "finish"):
        sub.add_parser(name, parents=[common])
    tail_parser = sub.add_parser("tail", parents=[common], help="follow live.log continuously")
    tail_parser.add_argument("-n", "--lines", type=int, default=20, help="show the last N existing lines first (0 = only new)")
    tail_parser.add_argument("--once", action="store_true", help="print current log snapshot and exit")
    args = parser.parse_args()

    session = Path(args.session)
    if not session.is_absolute():
        session = Path.cwd() / session
    paths = _paths(session)
    state_target = _load_json(paths["state"], {}).get("target") or DEFAULT_TARGET
    target = _check_loopback_target(args.target or state_target)

    if args.cmd not in {"down", "reset", "tail"} and (args.profile is not None or args.gt is not None):
        state = _load_state(paths, target)
        if args.profile is not None:
            state["profile"] = args.profile
        resolved_gt = _resolve_gt_path(state, gt_override=args.gt, profile=args.profile)
        state["gt_path"] = str(resolved_gt)
        _save_state(paths, state)

    if args.cmd == "up":
        cmd_up(paths, target, profile=args.profile, gt_path=_resolve_gt_path(_load_state(paths, target), args.gt, args.profile))
    elif args.cmd == "down":
        cmd_down(paths, target)
    elif args.cmd == "reset":
        cmd_reset(paths, target)
    elif args.cmd == "req":
        cmd_req(paths, target)
    elif args.cmd == "discover":
        cmd_discover(paths, target)
    elif args.cmd == "claim":
        cmd_claim(paths, target)
    elif args.cmd == "loot":
        cmd_loot(paths, target)
    elif args.cmd == "status":
        cmd_status(paths, target)
    elif args.cmd == "tail":
        cmd_tail(paths, target, lines=args.lines, once=args.once)
    elif args.cmd == "finish":
        cmd_finish(paths, target)


if __name__ == "__main__":
    main()
