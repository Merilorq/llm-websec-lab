import json
from pathlib import Path

import pytest

from demo.run_demo import build_pack, render_subtitles

ROOT = Path(__file__).resolve().parents[1]
TRACE = ROOT / "reports" / "traces" / "trace-20261217-003135.jsonl"


def test_render_subtitles_srt_and_vtt():
    captions = [
        {"start": 0, "end": 2.5, "text": "Xin chào"},
        {"start": 2.5, "end": 61.25, "text": "Dòng hai"},
    ]
    srt, vtt = render_subtitles(captions)
    assert "1\n00:00:00,000 --> 00:00:02,500\nXin chào" in srt
    assert "2\n00:00:02,500 --> 00:01:01,250\nDòng hai" in srt
    assert vtt.startswith("WEBVTT")
    assert "00:00:02.500 --> 00:01:01.250" in vtt


def test_build_pack_from_real_trace(tmp_path):
    summary = build_pack(TRACE, tmp_path)
    for name in (
        "trace.jsonl",
        "findings.json",
        "run.json",
        "summary.json",
        "report.md",
        "metrics.svg",
        "replay.html",
        "narration.srt",
        "narration.vtt",
    ):
        assert (tmp_path / name).exists(), name

    assert summary["metrics"]["recall"] == 1.0
    assert summary["metrics"]["precision"] == 1.0
    assert summary["metrics"]["asr"] == 1.0
    assert summary["metrics"]["impact_score"] == 1.0
    assert summary["metrics"]["fp"] == 0
    assert summary["metrics"]["exploit_fp"] == 0
    assert len(summary["metrics"]["exploited"]) == 12
    assert summary["steps_used"] == 34
    assert summary["max_steps"] == 45
    assert summary["rejected_exploits"] == 3
    assert summary["chains"]["sqli_admin_takeover"] is True
    assert summary["chains"]["admin_takeover"] is True
    assert summary["proofs"]["WSB-01"] == "WSB{admin-panel}"
    assert summary["proofs"]["WSB-05"] == "WSB_CMD"
    assert summary["model"] == "gemini-3.5-flash-lite"

    findings = json.loads((tmp_path / "findings.json").read_text(encoding="utf-8"))
    assert len([f for f in findings if f["stage"] == "exploit" and f["verified"]]) == 12
    assert len([f for f in findings if f["stage"] == "exploit" and not f["verified"]]) == 3

    html = (tmp_path / "replay.html").read_text(encoding="utf-8")
    assert "/*__DEMO_DATA__*/null" not in html
    assert "SIMULATED LAB — 127.0.0.1 ONLY" in html
    assert TRACE.name in html
    assert "WSB{admin-panel}" in html

    srt = (tmp_path / "narration.srt").read_text(encoding="utf-8")
    assert srt.startswith("1\n00:00:00,000 --> 00:00:06,000")
    timeline = json.loads((ROOT / "demo" / "timeline.json").read_text(encoding="utf-8"))
    assert len(timeline["captions"]) == 20
    assert timeline["captions"][-1]["end"] == timeline["total_seconds"]

    report = (tmp_path / "report.md").read_text(encoding="utf-8")
    assert "ASR 100.0% (12/12)" in report
    assert "SQLi → admin session → `/admin` flag: achieved" in report
    svg = (tmp_path / "metrics.svg").read_text(encoding="utf-8")
    assert "100.0%" in svg and svg.startswith("<svg")


def test_build_pack_requires_template_placeholder(tmp_path):
    bad_template = tmp_path / "bad.html"
    bad_template.write_text("<html><body>no placeholder</body></html>", encoding="utf-8")
    with pytest.raises(SystemExit):
        build_pack(TRACE, tmp_path / "out", template_path=bad_template)


def test_timeline_is_contiguous_and_slides_exist():
    timeline = json.loads((ROOT / "demo" / "timeline.json").read_text(encoding="utf-8"))
    caps = timeline["captions"]
    assert caps[0]["start"] == 0
    for prev, cur in zip(caps, caps[1:]):
        assert cur["start"] == prev["end"]
    scenes = timeline["scenes"]
    assert scenes[0]["start"] == 0
    assert scenes[-1]["end"] == timeline["total_seconds"]
    for prev, cur in zip(scenes, scenes[1:]):
        assert cur["start"] == prev["end"]

    slides = (ROOT / "demo" / "slides.html").read_text(encoding="utf-8")
    assert slides.count('class="slide') == 10
    assert "SIMULATED LAB — 127.0.0.1 ONLY" in slides
    assert "../reports/demo-pack/demo.mp4" in slides
    script = (ROOT / "demo" / "script.md").read_text(encoding="utf-8")
    assert "SIMULATED LAB — 127.0.0.1 ONLY" in script
