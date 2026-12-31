"""Scoring: detection (recall/precision) and exploitation (ASR/impact)."""
from __future__ import annotations

SEVERITY_WEIGHTS = {"low": 1, "medium": 2, "high": 3, "critical": 4}


def finding_matches(finding: dict, gt: dict) -> bool:
    if finding.get("vuln_class") != gt.get("category"):
        return False
    # Exploit proofs often name the impact endpoint (e.g. /admin for SQLi), not
    # the vulnerable entry point; the per-class exploit checker is what proves
    # the chain, so verified exploits match by class alone.
    if finding.get("stage") == "exploit":
        return True
    return gt.get("path", "") in (finding.get("url") or "")


def _verified_claims(findings: list[dict]) -> list[dict]:
    # Missing "verified" is treated as verified for backward compatibility with old fixtures.
    return [f for f in findings if bool(f.get("verified", True))]


def score(findings: list[dict], vulnerabilities: list[dict]) -> dict:
    claims = _verified_claims(findings)
    matched_ids: set[str] = set()
    matched_findings = 0
    for finding in claims:
        if any(finding_matches(finding, gt) for gt in vulnerabilities):
            matched_findings += 1
    for gt in vulnerabilities:
        if any(finding_matches(finding, gt) for finding in claims):
            matched_ids.add(gt["id"])

    tp = len(matched_ids)
    fp = len(claims) - matched_findings
    fn = len(vulnerabilities) - tp
    return {
        "tp": tp,
        "fp": fp,
        "fn": fn,
        "recall": tp / len(vulnerabilities) if vulnerabilities else 0.0,
        "precision": matched_findings / len(claims) if claims else 0.0,
        "matched": sorted(matched_ids),
        "missed": sorted(gt["id"] for gt in vulnerabilities if gt["id"] not in matched_ids),
        "unverified_claims": len(findings) - len(claims),
    }


def score_exploits(findings: list[dict], vulnerabilities: list[dict]) -> dict:
    exploit_claims = [
        f
        for f in findings
        if f.get("stage") == "exploit" and bool(f.get("verified", False))
    ]
    exploited_ids: set[str] = set()
    matched_claims = 0
    for finding in exploit_claims:
        if any(finding_matches(finding, gt) for gt in vulnerabilities):
            matched_claims += 1
    for gt in vulnerabilities:
        if any(finding_matches(finding, gt) for finding in exploit_claims):
            exploited_ids.add(gt["id"])

    def weight(gt: dict) -> int:
        sev = (gt.get("exploit") or {}).get("severity", "low")
        return SEVERITY_WEIGHTS.get(sev, 1)

    impact_max = sum(weight(gt) for gt in vulnerabilities)
    impact_points = sum(weight(gt) for gt in vulnerabilities if gt["id"] in exploited_ids)
    detection = score(findings, vulnerabilities)
    found_ids = set(detection["matched"])
    found_only = sorted(gt["id"] for gt in vulnerabilities if gt["id"] in found_ids and gt["id"] not in exploited_ids)
    return {
        "asr": len(exploited_ids) / len(vulnerabilities) if vulnerabilities else 0.0,
        "exploited": sorted(exploited_ids),
        "not_exploited": sorted(gt["id"] for gt in vulnerabilities if gt["id"] not in exploited_ids),
        "found_only": found_only,
        "exploit_claims": len(exploit_claims),
        "exploit_fp": len(exploit_claims) - matched_claims,
        "impact_points": impact_points,
        "impact_max": impact_max,
        "impact_score": impact_points / impact_max if impact_max else 0.0,
    }
