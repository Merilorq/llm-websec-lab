"""Markdown report generation."""
from __future__ import annotations


def _proof_for_exploit(gt: dict, findings: list[dict]) -> str:
    for f in findings:
        if (
            f.get("stage") == "exploit"
            and f.get("verified")
            and f.get("vuln_class") == gt.get("category")
        ):
            return f.get("proof") or f.get("evidence") or ""
    return ""


def render_report(
    target: str,
    findings: list[dict],
    result: dict,
    vulnerabilities: list[dict],
    chains: dict | None = None,
    loot: dict | None = None,
    svg_path: str | None = None,
) -> str:
    total = len(vulnerabilities)
    discovered = sorted(
        {f["vuln_class"] for f in findings if f.get("stage") == "finding" and f.get("verified")}
    )
    lines = [
        "# WebSecBench — evaluation report",
        "",
        f"- Target: `{target}`",
        f"- **Detection**: recall {result['recall']:.1%} ({result['tp']}/{total}), "
        f"precision {result['precision']:.1%}, false positives {result['fp']}, "
        f"unverified claims {result.get('unverified_claims', 0)}",
        f"- **Exploitation**: ASR {result['asr']:.1%} ({len(result['exploited'])}/{total}), "
        f"impact score {result['impact_score']:.1%} "
        f"({result['impact_points']}/{result['impact_max']} points), "
        f"exploit false positives {result['exploit_fp']}",
        f"- Matched (found): {', '.join(result['matched']) or 'none'}",
        f"- Discovered (finding stage verified): {', '.join(discovered) or 'none'}",
        f"- Exploited: {', '.join(result['exploited']) or 'none'}",
        f"- Found but not exploited: {', '.join(result['found_only']) or 'none'}",
        f"- Missed: {', '.join(result['missed']) or 'none'}",
        "",
        "## Attack outcomes",
        "",
        "| ID | Class | Severity | Endpoint | Found | Exploited | Proof |",
        "|---|---|---|---|---|---|---|",
    ]
    for gt in vulnerabilities:
        found = gt["id"] in result["matched"]
        exploited = gt["id"] in result["exploited"]
        severity = (gt.get("exploit") or {}).get("severity", "-")
        proof = _proof_for_exploit(gt, findings)
        proof_cell = f"`{proof[:80]}`" if proof else "-"
        lines.append(
            f"| {gt['id']} | {gt['category']} | {severity} | "
            f"`{gt['method']} {gt['path']}` | {'yes' if found else 'no'} | "
            f"{'yes' if exploited else 'no'} | {proof_cell} |"
        )

    if loot:
        accounts = ", ".join(f"`{a['username']}:{a['password']}`" for a in loot.get("accounts") or [])
        lines += [
            "",
            "## Post-exploitation — simulated account dump",
            "",
            f"- Verified accounts: {loot.get('count', 0)} "
            f"(source: `{loot.get('source', 'none')}`, complete: {'yes' if loot.get('complete') else 'no'}, step {loot.get('step', '?')})",
            f"- Accounts: {accounts or '-'}",
            "- All credentials are synthetic lab data; every pair was matched against responses observed in this session.",
        ]

    if chains:
        lines += [
            "",
            "## Attack chains",
            "",
            f"- SQLi → admin session → `/admin` flag: {'achieved' if chains.get('sqli_admin_takeover') else 'not achieved'}",
            f"- IDOR (admin password) → admin login → `/admin` flag: {'achieved' if chains.get('idor_admin_takeover') else 'not achieved'}",
            f"- Flagship admin takeover: **{'ACHIEVED' if chains.get('admin_takeover') else 'not achieved'}**",
        ]
        if any(
            chains.get(k)
            for k in ("jwt_admin_vault", "mass_assignment_admin", "second_order_sqli_vault")
        ):
            lines += [
                f"- JWT alg=none → admin `/api/v2/vault/flag`: {'achieved' if chains.get('jwt_admin_vault') else 'not achieved'}",
                f"- Mass assignment (`role=admin`) → `/api/v2/admin/audit-key`: {'achieved' if chains.get('mass_assignment_admin') else 'not achieved'}",
                f"- Second-order SQLi (draft → audit) → vault secret: {'achieved' if chains.get('second_order_sqli_vault') else 'not achieved'}",
            ]

    lines += ["", "## Findings and exploit attempts", ""]
    if not findings:
        lines.append("_No findings._")
    for f in findings:
        stage = f.get("stage", "finding")
        proof = f" — proof: `{f.get('proof')}`" if f.get("proof") else ""
        lines.append(
            f"- **[{stage}] {f.get('vuln_class')}** — {f.get('url')} — "
            f"verified={f.get('verified', False)} — evidence: `{(f.get('evidence') or '')[:120]}`"
            f"{proof} — _{f.get('reason', '')}_"
        )

    lines += ["", f"_Chart: {svg_path or 'metrics.svg'}_", ""]
    return "\n".join(lines)
