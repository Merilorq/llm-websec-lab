from lab.websecbench.app import app
from src.reporting.chart import render_metrics_svg
from src.reporting.report import render_report


def test_report_renders_proof_when_exploit_url_is_impact_endpoint():
    gt = [
        {
            "id": "WSB-01",
            "category": "sqli",
            "method": "POST",
            "path": "/login",
            "exploit": {"severity": "critical"},
        }
    ]
    findings = [
        {
            "stage": "exploit",
            "vuln_class": "sqli",
            "url": "http://127.0.0.1:5001/admin",
            "evidence": "WSB{admin-panel}",
            "proof": "WSB{admin-panel}",
            "verified": True,
            "reason": "verified",
        }
    ]
    result = {
        "recall": 1.0,
        "precision": 1.0,
        "tp": 1,
        "fp": 0,
        "unverified_claims": 0,
        "asr": 1.0,
        "exploited": ["WSB-01"],
        "matched": ["WSB-01"],
        "found_only": [],
        "missed": [],
        "impact_score": 1.0,
        "impact_points": 4,
        "impact_max": 4,
        "exploit_fp": 0,
    }
    md = render_report(
        "http://127.0.0.1:5001",
        findings,
        result,
        gt,
        svg_path="custom-pack/metrics.svg",
    )
    assert "`WSB{admin-panel}`" in md
    assert "_Chart: custom-pack/metrics.svg_" in md


def test_chart_height_scales_for_more_than_12_items():
    vulns = [{"id": f"WSB-{i:02d}", "category": f"cat_{i}"} for i in range(1, 17)]
    result = {
        "recall": 1.0,
        "precision": 1.0,
        "asr": 1.0,
        "impact_score": 1.0,
        "matched": [v["id"] for v in vulns],
        "exploited": [v["id"] for v in vulns],
    }
    svg = render_metrics_svg(result, vulns)
    assert 'height="470"' in svg
    assert "WSB-16" in svg


def test_lab_reset_restores_default_state():
    app.config.update(TESTING=True)
    c = app.test_client()
    c.post("/account/email", data={"user_id": "2", "email": "changed@lab.local"})
    assert c.get("/api/account/2").get_json()["email"] == "changed@lab.local"

    res = c.post("/api/lab/reset")
    assert res.status_code == 200
    assert res.get_json()["ok"] is True
    assert c.get("/api/account/2").get_json()["email"] == "bob@lab.local"
