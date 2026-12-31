"""Dependency-free SVG metrics chart for the demo-pack and slides."""
from __future__ import annotations

from html import escape


def render_metrics_svg(result: dict, vulnerabilities: list[dict]) -> str:
    rows_count = max(1, (len(vulnerabilities) + 3) // 4)
    width, height = 1100, 310 + rows_count * 40
    bars = [
        ("Detection recall", result["recall"], "#38bdf8"),
        ("Detection precision", result["precision"], "#818cf8"),
        ("Attack success (ASR)", result["asr"], "#f97316"),
        ("Impact score", result["impact_score"], "#f43f5e"),
    ]
    parts = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}" font-family="Segoe UI, Arial, sans-serif">',
        '<rect width="100%" height="100%" rx="18" fill="#0f172a"/>',
        '<text x="36" y="48" fill="#f8fafc" font-size="26" font-weight="700">WebSecBench — metrics</text>',
        '<text x="36" y="76" fill="#94a3b8" font-size="14">Local simulated lab · harmless proof-of-impact markers</text>',
    ]
    for idx, (label, value, color) in enumerate(bars):
        x = 36 + idx * 260
        parts += [
            f'<rect x="{x}" y="110" width="224" height="118" rx="14" fill="#1e293b"/>',
            f'<text x="{x + 18}" y="142" fill="#cbd5e1" font-size="14">{escape(label)}</text>',
            f'<text x="{x + 18}" y="194" fill="{color}" font-size="38" font-weight="700">{value:.1%}</text>',
            f'<rect x="{x + 18}" y="210" width="188" height="6" rx="3" fill="#334155"/>',
            f'<rect x="{x + 18}" y="210" width="{max(0.0, min(1.0, value)) * 188:.1f}" height="6" rx="3" fill="{color}"/>',
        ]
    parts.append('<text x="36" y="272" fill="#cbd5e1" font-size="16" font-weight="600">Per-vulnerability status</text>')
    for idx, gt in enumerate(vulnerabilities):
        col = idx % 4
        row = idx // 4
        x = 36 + col * 258
        y = 292 + row * 40
        found = gt["id"] in result["matched"]
        exploited = gt["id"] in result["exploited"]
        fill = "#166534" if exploited else ("#1e40af" if found else "#7f1d1d")
        status = "EXPLOITED" if exploited else ("FOUND" if found else "MISSED")
        parts += [
            f'<rect x="{x}" y="{y}" width="240" height="30" rx="8" fill="{fill}"/>',
            f'<text x="{x + 10}" y="{y + 20}" fill="#f8fafc" font-size="12" font-weight="600">{gt["id"]} · {escape(gt["category"][:16])}</text>',
            f'<text x="{x + 230}" y="{y + 20}" fill="#e2e8f0" font-size="10" font-weight="700" text-anchor="end">{status}</text>',
        ]
    parts.append("</svg>")
    return "\n".join(parts)
