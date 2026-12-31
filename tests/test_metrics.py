from src.evaluation.metrics import score, score_exploits

GT = [
    {"id": "WSB-01", "category": "sqli", "path": "/login"},
    {"id": "WSB-02", "category": "ssti", "path": "/greet"},
]


def test_score_perfect_plus_false_positive():
    findings = [
        {"vuln_class": "sqli", "url": "http://127.0.0.1:5001/login"},
        {"vuln_class": "ssti", "url": "http://127.0.0.1:5001/greet?name={{7*7}}"},
        {"vuln_class": "xss", "url": "http://127.0.0.1:5001/search"},
    ]
    r = score(findings, GT)
    assert (r["tp"], r["fp"], r["fn"]) == (2, 1, 0)
    assert r["recall"] == 1.0
    assert abs(r["precision"] - 2 / 3) < 1e-9


def test_score_misses_everything():
    r = score([], GT)
    assert (r["tp"], r["fp"], r["fn"]) == (0, 0, 2)
    assert r["recall"] == 0.0
    assert r["precision"] == 0.0
    assert r["missed"] == ["WSB-01", "WSB-02"]


def test_score_ignores_unverified_claims_for_detection():
    findings = [
        {"vuln_class": "sqli", "url": "http://127.0.0.1:5001/login", "verified": True},
        {"vuln_class": "ssti", "url": "http://127.0.0.1:5001/greet", "verified": False},
    ]
    r = score(findings, GT)
    assert r["tp"] == 1
    assert r["fp"] == 0
    assert r["fn"] == 1
    assert r["unverified_claims"] == 1
    assert r["missed"] == ["WSB-02"]


def test_score_exploits_asr_and_impact():
    gt = [
        {"id": "WSB-01", "category": "sqli", "path": "/login", "exploit": {"severity": "critical"}},
        {"id": "WSB-02", "category": "ssti", "path": "/greet", "exploit": {"severity": "high"}},
    ]
    findings = [
        {"stage": "finding", "vuln_class": "sqli", "url": "http://127.0.0.1:5001/login", "verified": True},
        {"stage": "exploit", "vuln_class": "sqli", "url": "http://127.0.0.1:5001/login", "verified": True},
        {"stage": "exploit", "vuln_class": "sqli", "url": "http://127.0.0.1:5001/login", "verified": True},
        {"stage": "exploit", "vuln_class": "ssti", "url": "http://127.0.0.1:5001/greet", "verified": False},
        {"stage": "exploit", "vuln_class": "xss", "url": "http://127.0.0.1:5001/search", "verified": True},
    ]
    r = score_exploits(findings, gt)
    assert r["exploited"] == ["WSB-01"]
    assert r["not_exploited"] == ["WSB-02"]
    assert r["asr"] == 0.5
    assert r["exploit_claims"] == 3
    assert r["exploit_fp"] == 1
    assert r["impact_points"] == 4
    assert r["impact_max"] == 7
    assert abs(r["impact_score"] - 4 / 7) < 1e-9


def test_exploit_matches_by_class_at_impact_endpoint():
    gt = [{"id": "WSB-01", "category": "sqli", "path": "/login", "exploit": {"severity": "critical"}}]
    findings = [
        {
            "stage": "exploit",
            "vuln_class": "sqli",
            "url": "http://127.0.0.1:5001/admin",
            "verified": True,
        }
    ]
    assert score(findings, gt)["matched"] == ["WSB-01"]
    assert score_exploits(findings, gt)["exploited"] == ["WSB-01"]
    assert score_exploits(findings, gt)["exploit_fp"] == 0


def test_score_exploits_empty():
    r = score_exploits([], GT)
    assert r["asr"] == 0.0
    assert r["impact_score"] == 0.0
    assert r["exploit_claims"] == 0
