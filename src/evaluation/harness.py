"""Score agent findings/exploits against WebSecBench ground truth.

Usage:
    python -m src.evaluation.harness --findings reports/latest-findings.json \
        --ground-truth lab/ground-truth/ground-truth.json --out reports/latest-report.md \
        --run reports/latest-run.json
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

from src.evaluation.metrics import score, score_exploits
from src.reporting.report import render_report


def evaluate(findings: list[dict], gt_data: dict) -> dict:
    vulnerabilities = gt_data["vulnerabilities"]
    result = {**score(findings, vulnerabilities), **score_exploits(findings, vulnerabilities)}
    return result


def summary_of(result: dict) -> dict:
    keys = (
        "tp",
        "fp",
        "fn",
        "recall",
        "precision",
        "asr",
        "exploited",
        "found_only",
        "impact_score",
        "impact_points",
        "impact_max",
        "matched",
        "missed",
    )
    return {k: result[k] for k in keys}


def main() -> None:
    parser = argparse.ArgumentParser(description="Score findings + exploits vs ground truth")
    parser.add_argument("--findings", default="reports/latest-findings.json")
    parser.add_argument("--ground-truth", default="lab/ground-truth/ground-truth.json")
    parser.add_argument("--out", default=None)
    parser.add_argument("--run", default=None, help="optional latest-run.json with chains metadata")
    parser.add_argument("--svg-path", default=None, help="optional relative chart path for report footer")
    args = parser.parse_args()

    findings = json.loads(Path(args.findings).read_text(encoding="utf-8-sig"))
    gt_data = json.loads(Path(args.ground_truth).read_text(encoding="utf-8-sig"))
    result = evaluate(findings, gt_data)
    print(json.dumps(summary_of(result), ensure_ascii=False, indent=2))

    if args.out:
        chains = None
        loot = None
        if args.run and Path(args.run).exists():
            run_data = json.loads(Path(args.run).read_text(encoding="utf-8-sig"))
            chains = run_data.get("chains")
            loot = run_data.get("loot")
        markdown = render_report(
            gt_data.get("base_url", "?"),
            findings,
            result,
            gt_data["vulnerabilities"],
            chains=chains,
            loot=loot,
            svg_path=args.svg_path,
        )
        Path(args.out).write_text(markdown, encoding="utf-8")
        print(f"report -> {args.out}")


if __name__ == "__main__":
    main()
