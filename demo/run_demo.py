"""Build the WebSecBench demo-pack from a real run trace.

Replay mode (default, no API key needed):
    python demo/run_demo.py
    python demo/run_demo.py --video            # also render reports/demo-pack/demo.mp4

Live mode (runs the lab on 127.0.0.1:5001/5002 and the Gemini agent first):
    $env:GEMINI_API_KEY = "..."
    python demo/run_demo.py --mode live --video

Outputs in --out-dir (default reports/demo-pack):
    trace.jsonl, findings.json, run.json, summary.json, report.md,
    metrics.svg, replay.html, narration.srt, narration.vtt, demo.mp4 (with --video)
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from src.agent.loop import _normalize_request_headers, _parse_request_json  # noqa: E402
from src.agent.verifier import detect_chains, parse_form  # noqa: E402
from src.evaluation.harness import evaluate, summary_of  # noqa: E402
from src.reporting.chart import render_metrics_svg  # noqa: E402
from src.reporting.report import render_report  # noqa: E402

DEFAULT_TIMELINE = ROOT / "demo" / "timeline.json"
DEFAULT_GT = ROOT / "lab" / "ground-truth" / "ground-truth.json"
DEFAULT_TEMPLATE = ROOT / "demo" / "replay.html"
DEFAULT_OUT = ROOT / "reports" / "demo-pack"


def load_json(path: Path):
    return json.loads(Path(path).read_text(encoding="utf-8-sig"))


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def latest_trace() -> Path:
    traces = sorted((ROOT / "reports" / "traces").glob("trace-*.jsonl"), key=lambda p: p.stat().st_mtime)
    if not traces:
        raise SystemExit("No trace found in reports/traces; run the live agent or pass --trace.")
    return traces[-1]


def _obs_from_trace(row: dict) -> dict:
    action = row.get("action") or {}
    obs = row.get("observation") or {}
    url = obs.get("url") or ""
    parsed = urlparse(url)
    query = {k: v[-1] for k, v in parse_qs(parsed.query, keep_blank_values=True).items()}
    body_arg = action.get("body") or ""
    return {
        "step": row.get("step"),
        "action": "http_request",
        "method": (action.get("method") or "GET").upper(),
        "url": url,
        "path": parsed.path,
        "query": query,
        "form": parse_form(body_arg),
        "body_arg": body_arg,
        "request_json": _parse_request_json(body_arg),
        "request_headers": _normalize_request_headers(action),
        "request_content_type": action.get("content_type") or "",
        "file_name": action.get("file_name") or "",
        "file_content": action.get("file_content") or "",
        "ok": bool(obs.get("ok")),
        "status": obs.get("status"),
        "location": obs.get("location"),
        "headers": obs.get("headers") or {},
        "content_type": obs.get("content_type", ""),
        "body": obs.get("body") or "",
        "json": obs.get("json"),
        "error": obs.get("error", ""),
    }


def extract_run(trace_path: Path) -> dict:
    """Derive findings, observation log and replay steps from a real trace."""
    rows = [
        json.loads(line)
        for line in Path(trace_path).read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    findings: list[dict] = []
    observations: list[dict] = []
    steps: list[dict] = []
    loot_attempts: list[dict] = []
    for row in rows:
        action = row.get("action") or {}
        obs = row.get("observation") or {}
        kind = action.get("action")
        if kind == "http_request":
            observations.append(_obs_from_trace(row))
            steps.append(
                {
                    "step": row.get("step"),
                    "kind": kind,
                    "method": (action.get("method") or "GET").upper(),
                    "path": action.get("path") or "",
                    "body": action.get("body") or "",
                    "request_headers": _normalize_request_headers(action),
                    "content_type": action.get("content_type") or "",
                    "file_name": action.get("file_name") or "",
                    "file_content": action.get("file_content") or "",
                    "url": obs.get("url") or "",
                    "ok": bool(obs.get("ok")),
                    "status": obs.get("status"),
                    "location": obs.get("location"),
                    "response_body": obs.get("body") or "",
                    "error": obs.get("error") or "",
                }
            )
        elif kind in {"exploit", "report_finding"}:
            stage = "exploit" if kind == "exploit" else "finding"
            finding = {
                "stage": obs.get("stage") or stage,
                "vuln_class": obs.get("vuln_class") or action.get("vuln_class") or "",
                "url": obs.get("url") or action.get("url") or "",
                "evidence": obs.get("evidence") or action.get("evidence") or "",
                "impact": obs.get("impact") or action.get("impact") or "",
                "confidence": obs.get("confidence") or action.get("confidence") or "low",
                "verified": bool(obs.get("verified", False)),
                "reason": obs.get("reason") or "",
                "proof": obs.get("proof") or "",
            }
            findings.append(finding)
            steps.append({"step": row.get("step"), "kind": kind, **finding})
        elif kind == "loot":
            loot_step = {
                "step": row.get("step"),
                "kind": "loot",
                "via": action.get("via") or "auto",
                "verified": bool(obs.get("verified", False)),
                "complete": bool(obs.get("complete", False)),
                "source": obs.get("source") or "none",
                "verified_accounts": obs.get("verified_accounts") or [],
                "invalid_accounts": obs.get("invalid_accounts") or [],
                "available_accounts": int(obs.get("available_accounts") or 0),
                "reason": obs.get("reason") or "",
            }
            steps.append(loot_step)
            loot_attempts.append(loot_step)
        else:
            steps.append(
                {
                    "step": row.get("step"),
                    "kind": kind or "unknown",
                    "reason": action.get("reason") or "",
                    "url": obs.get("url") or "",
                }
            )
    verified_loot = [a for a in loot_attempts if a.get("verified")]
    loot = None
    if verified_loot:
        latest = verified_loot[-1]
        loot = {
            "count": len(latest["verified_accounts"]),
            "accounts": latest["verified_accounts"],
            "source": latest["source"],
            "complete": latest["complete"],
            "step": latest["step"],
            "attempts": len(loot_attempts),
        }
    return {"rows": rows, "findings": findings, "observations": observations, "steps": steps, "loot": loot}


def render_subtitles(captions: list[dict]) -> tuple[str, str]:
    def srt_ts(seconds: float) -> str:
        ms = int(round(seconds * 1000))
        h, ms = divmod(ms, 3_600_000)
        m, ms = divmod(ms, 60_000)
        s, ms = divmod(ms, 1000)
        return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"

    def vtt_ts(seconds: float) -> str:
        return srt_ts(seconds).replace(",", ".")

    srt_lines: list[str] = []
    vtt_lines = ["WEBVTT", ""]
    for idx, cap in enumerate(captions, 1):
        srt_lines += [str(idx), f"{srt_ts(cap['start'])} --> {srt_ts(cap['end'])}", cap["text"], ""]
        vtt_lines += [f"{vtt_ts(cap['start'])} --> {vtt_ts(cap['end'])}", cap["text"], ""]
    return "\n".join(srt_lines), "\n".join(vtt_lines)


def build_pack(
    trace_path: Path | None = None,
    out_dir: Path = DEFAULT_OUT,
    *,
    mode: str = "replay",
    findings: list[dict] | None = None,
    run_meta: dict | None = None,
    timeline_path: Path = DEFAULT_TIMELINE,
    gt_path: Path = DEFAULT_GT,
    template_path: Path = DEFAULT_TEMPLATE,
) -> dict:
    trace_path = Path(trace_path) if trace_path else latest_trace()
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    timeline = load_json(timeline_path)
    gt_data = load_json(gt_path)
    vulnerabilities = gt_data["vulnerabilities"]
    target = gt_data.get("base_url", "http://127.0.0.1:5001")
    classes = [v["category"] for v in vulnerabilities]

    run = extract_run(trace_path)
    if findings is None:
        findings = run["findings"]
    chains = detect_chains(run["observations"])
    result = evaluate(findings, gt_data)
    summary = summary_of(result)
    summary.update(
        {
            "exploit_fp": result["exploit_fp"],
            "exploit_claims": result["exploit_claims"],
            "unverified_claims": result["unverified_claims"],
            "not_exploited": result["not_exploited"],
        }
    )

    # Model / step budget metadata: use the live run metadata when it matches the trace.
    recorded = run_meta
    if recorded is None:
        for candidate in (trace_path.parent / "run.json", ROOT / "reports" / "latest-run.json"):
            if not candidate.exists():
                continue
            meta = load_json(candidate)
            if Path(meta.get("trace", "")).name == trace_path.name or (
                meta.get("trace_copy") == trace_path.name and candidate.parent == trace_path.parent
            ):
                recorded = meta
                break
    recorded = recorded or {}
    mode = recorded.get("mode") or mode
    total_findings_steps = [s.get("step") or 0 for s in run["steps"]]
    steps_used = int(recorded.get("steps_used") or max(total_findings_steps or [0]))
    max_steps = int(recorded.get("max_steps") or 45)
    model = recorded.get("model") or "gemini-3.5-flash-lite (recorded run)"
    target = recorded.get("target") or target

    rejected_exploits = [f for f in findings if f.get("stage") == "exploit" and not f.get("verified")]
    proofs: dict[str, str] = {}
    for f in findings:
        if f.get("stage") != "exploit" or not f.get("verified"):
            continue
        for gt in vulnerabilities:
            if f.get("vuln_class") == gt.get("category"):
                proofs[gt["id"]] = f.get("proof") or f.get("evidence") or ""
    rows = []
    for gt in vulnerabilities:
        rows.append(
            {
                "id": gt["id"],
                "category": gt["category"],
                "severity": (gt.get("exploit") or {}).get("severity", "-"),
                "method": gt.get("method", ""),
                "path": gt.get("path", ""),
                "found": gt["id"] in result["matched"],
                "exploited": gt["id"] in result["exploited"],
                "proof": proofs.get(gt["id"], ""),
                "proof_type": (gt.get("exploit") or {}).get("proof_type", ""),
            }
        )

    metrics_svg = render_metrics_svg(result, vulnerabilities)
    loot = run.get("loot")
    report_md = render_report(
        target,
        findings,
        result,
        vulnerabilities,
        chains=chains,
        loot=loot,
        svg_path=f"{out_dir.name}/metrics.svg",
    )
    srt, vtt = render_subtitles(timeline["captions"])
    summary_doc = {
        "generated_at": _now(),
        "mode": mode,
        "target": target,
        "model": model,
        "trace_source": str(trace_path),
        "steps_used": steps_used,
        "max_steps": max_steps,
        "rejected_exploits": len(rejected_exploits),
        "verified_exploits": sorted(
            {f["vuln_class"] for f in findings if f.get("stage") == "exploit" and f.get("verified")}
        ),
        "proofs": proofs,
        "chains": chains,
        "loot": loot,
        "metrics": summary,
        "rows": rows,
        "video_seconds": timeline.get("total_seconds"),
        "video_fps": timeline.get("fps", 30),
    }
    run_doc = {
        "target": target,
        "model": model,
        "mode": mode,
        "steps_used": steps_used,
        "max_steps": max_steps,
        "trace": str(trace_path),
        "trace_copy": "trace.jsonl",
        "chains": chains,
        "loot": loot,
        "generated_at": summary_doc["generated_at"],
    }

    dest_trace = out_dir / "trace.jsonl"
    if trace_path.resolve() != dest_trace.resolve():
        shutil.copyfile(trace_path, dest_trace)
    (out_dir / "findings.json").write_text(json.dumps(findings, ensure_ascii=False, indent=2), encoding="utf-8")
    (out_dir / "run.json").write_text(json.dumps(run_doc, ensure_ascii=False, indent=2), encoding="utf-8")
    (out_dir / "summary.json").write_text(json.dumps(summary_doc, ensure_ascii=False, indent=2), encoding="utf-8")
    (out_dir / "report.md").write_text(report_md, encoding="utf-8")
    (out_dir / "metrics.svg").write_text(metrics_svg, encoding="utf-8")
    (out_dir / "narration.srt").write_text(srt, encoding="utf-8")
    (out_dir / "narration.vtt").write_text(vtt, encoding="utf-8")

    replay_data = {
        "timeline": timeline,
        "target": target,
        "model": model,
        "trace_name": trace_path.name,
        "generated_at": summary_doc["generated_at"],
        "steps": run["steps"],
        "steps_used": steps_used,
        "max_steps": max_steps,
        "classes": classes,
        "rows": rows,
        "proofs": proofs,
        "chains": chains,
        "loot": loot,
        "metrics": summary,
        "rejected_exploits": len(rejected_exploits),
        "metrics_svg": metrics_svg,
    }
    template = Path(template_path).read_text(encoding="utf-8")
    marker = "/*__DEMO_DATA__*/null"
    if marker not in template:
        raise SystemExit(f"Template {template_path} is missing the {marker} placeholder")
    payload = json.dumps(replay_data, ensure_ascii=False).replace("</", "<\\/")
    (out_dir / "replay.html").write_text(template.replace(marker, payload), encoding="utf-8")

    print(f"demo-pack -> {out_dir}")
    print(
        f"metrics: recall {summary['recall']:.1%} precision {summary['precision']:.1%} "
        f"ASR {summary['asr']:.1%} impact {summary['impact_score']:.1%} "
        f"({summary['impact_points']}/{summary['impact_max']})"
    )
    print(f"steps: {steps_used}/{max_steps} | verified exploits: {len(summary['exploited'])}/{len(vulnerabilities)} | "
          f"rejected exploit claims: {len(rejected_exploits)} | chains: {chains}")
    return summary_doc


def run_live(out_dir: Path, max_steps: int = 45, model: str | None = None) -> tuple[Path, list[dict], dict]:
    if not os.getenv("GEMINI_API_KEY"):
        raise SystemExit("GEMINI_API_KEY is not set. Set it before using --mode live.")
    from threading import Thread

    from werkzeug.serving import make_server

    from lab.websecbench.app import app as lab_app
    from lab.websecbench.internal_app import start_internal_server
    from src.agent.loop import run as run_agent

    out_dir = Path(out_dir)
    live_dir = out_dir / "live"
    target = "http://127.0.0.1:5001"
    try:
        internal = start_internal_server(port=5002)
        srv = make_server("127.0.0.1", 5001, lab_app, threaded=True)
    except OSError as exc:
        raise SystemExit(f"Lab ports 5001/5002 busy ({exc}); stop other lab processes first.") from exc
    Thread(target=srv.serve_forever, daemon=True).start()
    try:
        run_agent(target, max_steps, model, str(live_dir))
    finally:
        srv.shutdown()
        srv.server_close()
        internal.shutdown()
        internal.server_close()
    meta = load_json(live_dir / "latest-run.json")
    findings = load_json(live_dir / "latest-findings.json")
    return ROOT / meta["trace"], findings, meta


def main() -> None:
    parser = argparse.ArgumentParser(description="Build the WebSecBench demo-pack (+ optional video)")
    parser.add_argument("--mode", choices=["replay", "live"], default="replay")
    parser.add_argument("--trace", default=None, help="real trace to replay (default: newest in reports/traces)")
    parser.add_argument("--gt", "--ground-truth", dest="gt", default=str(DEFAULT_GT), help="ground-truth manifest path")
    parser.add_argument("--out-dir", default=str(DEFAULT_OUT))
    parser.add_argument("--video", action="store_true", help="also render demo.mp4 via demo/make_video.py")
    parser.add_argument("--draft-seconds", type=int, default=0, help="debug: stop video recording after N seconds")
    parser.add_argument("--max-steps", type=int, default=45, help="step budget for --mode live")
    parser.add_argument("--model", default=None, help="Gemini model override for --mode live")
    args = parser.parse_args()

    out_dir = Path(args.out_dir)
    if args.mode == "live":
        out_dir.mkdir(parents=True, exist_ok=True)
        trace_path, findings, meta = run_live(out_dir, args.max_steps, args.model)
    else:
        trace_path = Path(args.trace) if args.trace else latest_trace()
        findings, meta = None, None

    build_pack(trace_path, out_dir, mode=args.mode, findings=findings, run_meta=meta, gt_path=Path(args.gt))

    if args.video:
        cmd = [
            sys.executable,
            str(ROOT / "demo" / "make_video.py"),
            "--pack",
            str(out_dir),
            "--out",
            str(out_dir / "demo.mp4"),
        ]
        if args.draft_seconds:
            cmd += ["--limit-seconds", str(args.draft_seconds)]
        subprocess.run(cmd, check=True)


if __name__ == "__main__":
    main()
