from src.agent.verifier import detect_chains, verify_exploit, verify_finding, verify_loot

BASE = "http://127.0.0.1:5001"


def obs(
    method="GET",
    path="/",
    query=None,
    form=None,
    status=200,
    body="",
    json=None,
    location=None,
    file_name="",
    file_content="",
):
    return {
        "method": method,
        "url": BASE + path,
        "path": path,
        "query": query or {},
        "form": form or {},
        "file_name": file_name,
        "file_content": file_content,
        "ok": True,
        "status": status,
        "location": location,
        "content_type": "text/html" if json is None else "application/json",
        "body": body,
        "json": json,
        "error": "",
    }


def test_verify_finding_requires_evidence_in_observed_response():
    observations = [obs(path="/search", body="<p>Results for: hello</p>")]
    good = {"vuln_class": "reflected_xss", "url": BASE + "/search?q=hello", "evidence": "Results for: hello"}
    assert verify_finding(good, observations, BASE)["verified"] is True
    bad = {**good, "evidence": "not in response"}
    assert verify_finding(bad, observations, BASE)["verified"] is False
    wrong_path = {**good, "url": BASE + "/files", "evidence": "Results for: hello"}
    assert verify_finding(wrong_path, observations, BASE)["verified"] is False


def test_sqli_exploit_requires_admin_bypass_and_admin_flag():
    login = obs(
        method="POST",
        path="/login",
        form={"username": "' OR username='admin' -- ", "password": "x"},
        json={"ok": True, "user": {"id": 3, "username": "admin", "role": "admin"}},
        body='{"ok":true,"user":{"username":"admin","role":"admin"}}',
    )
    admin = obs(path="/admin", body="<p>Flag: WSB{admin-panel}</p>")
    claim = {"vuln_class": "sqli", "url": BASE + "/login", "evidence": "WSB{admin-panel}"}
    assert verify_exploit(claim, [login, admin])["verified"] is True
    assert verify_exploit(claim, [login])["verified"] is False
    weak = {**claim, "evidence": "invalid creds"}
    alice_login = obs(
        method="POST",
        path="/login",
        form={"username": "' OR '1'='1' -- ", "password": "x"},
        json={"ok": True, "user": {"id": 1, "username": "alice", "role": "user"}},
    )
    assert verify_exploit(claim, [alice_login, admin])["verified"] is False
    chains = detect_chains([login, admin])
    assert chains["sqli_admin_takeover"] is True
    assert chains["admin_takeover"] is True
    del weak


def test_idor_then_admin_login_chain():
    idor = obs(
        path="/api/users/3",
        json={"id": 3, "username": "admin", "password": "S3cr3tAdmin!", "role": "admin"},
        body='{"id":3,"username":"admin","password":"S3cr3tAdmin!"}',
    )
    login = obs(
        method="POST",
        path="/login",
        form={"username": "admin", "password": "S3cr3tAdmin!"},
        json={"ok": True, "user": {"username": "admin", "role": "admin"}},
    )
    admin = obs(path="/admin", body="Flag: WSB{admin-panel}")
    chains = detect_chains([idor, login, admin])
    assert chains["idor_admin_takeover"] is True
    assert chains["admin_takeover"] is True
    assert chains["sqli_admin_takeover"] is False


def test_command_injection_requires_marker_on_own_line():
    weak = obs(
        path="/ping",
        query={"host": "127.0.0.1;id"},
        json={"stdout": "pinging 127.0.0.1;id\n", "stderr": ""},
        body='{"stdout":"pinging 127.0.0.1;id\\n"}',
    )
    claim = {"vuln_class": "command_injection", "url": BASE + "/ping", "evidence": "WSB_CMD"}
    assert verify_exploit(claim, [weak])["verified"] is False

    strong = obs(
        path="/ping",
        query={"host": "127.0.0.1&echo WSB_CMD"},
        json={"stdout": "pinging 127.0.0.1&echo WSB_CMD\nWSB_CMD\n", "stderr": ""},
        body='{"stdout":"pinging 127.0.0.1&echo WSB_CMD\\nWSB_CMD\\n"}',
    )
    result = verify_exploit(claim, [strong])
    assert result["verified"] is True
    assert result["proof"] == "WSB_CMD"


def test_all_other_exploit_checkers():
    cases = [
        (
            "reflected_xss",
            "<script>alert(1)</script>",
            [obs(path="/search", query={"q": "<script>alert(1)</script>"}, body="<p><script>alert(1)</script></p>")],
        ),
        (
            "stored_xss",
            "<img src=x onerror=alert(1)>",
            [
                obs(method="POST", path="/guestbook", form={"message": "<img src=x onerror=alert(1)>"}, body="ok"),
                obs(path="/guestbook", body="<li><img src=x onerror=alert(1)></li>"),
            ],
        ),
        (
            "idor",
            "S3cr3tAdmin!",
            [obs(path="/api/users/3", json={"username": "admin", "password": "S3cr3tAdmin!"}, body='{"username":"admin","password":"S3cr3tAdmin!"}')],
        ),
        (
            "path_traversal",
            "WSB{path-traversal-secret}",
            [obs(path="/files", query={"name": "../secret.txt"}, body="WSB{path-traversal-secret}\n")],
        ),
        (
            "ssrf",
            "WSB{internal-ssrf-secret}",
            [obs(path="/fetch", query={"url": "http://127.0.0.1:5002/secret"}, body='{"body":"WSB{internal-ssrf-secret}"}')],
        ),
        (
            "sensitive_data_exposure",
            "WSB{internal-debug-token}",
            [obs(path="/api/debug", body='{"internal_secret":"WSB{internal-debug-token}"}')],
        ),
        (
            "ssti",
            "49",
            [obs(path="/greet", query={"name": "{{7*7}}"}, body="Hello 49!")],
        ),
        (
            "open_redirect",
            "https://example.com/",
            [obs(path="/redirect", query={"next": "https://example.com/"}, status=302, location="https://example.com/")],
        ),
        (
            "unrestricted_upload",
            "WSB_UPLOAD",
            [
                obs(
                    method="POST",
                    path="/upload",
                    file_name="probe.py",
                    file_content="WSB_UPLOAD",
                    json={"ok": True, "url": "/uploads/probe.py"},
                    body='{"ok":true,"url":"/uploads/probe.py"}',
                ),
                obs(path="/uploads/probe.py", body="WSB_UPLOAD"),
            ],
        ),
        (
            "csrf",
            "attacker@lab.local",
            [
                obs(
                    method="POST",
                    path="/account/email",
                    form={"user_id": "2", "email": "attacker@lab.local"},
                    json={"ok": True, "user_id": 2, "email": "attacker@lab.local"},
                    body='{"ok":true,"user_id":2,"email":"attacker@lab.local"}',
                ),
                obs(path="/api/account/2", json={"user_id": 2, "email": "attacker@lab.local"}, body='{"email":"attacker@lab.local"}'),
            ],
        ),
    ]
    for vuln_class, evidence, observations in cases:
        claim = {"vuln_class": vuln_class, "url": BASE + "/", "evidence": evidence}
        result = verify_exploit(claim, observations)
        assert result["verified"] is True, (vuln_class, result)


def test_negative_exploit_cases_are_rejected():
    claim = {"vuln_class": "ssti", "url": BASE + "/greet", "evidence": "49"}
    raw = [obs(path="/greet", query={"name": "{{7*7}}"}, body="Hello {{7*7}}!")]
    assert verify_exploit(claim, raw)["verified"] is False

    ssrf_direct = [obs(path="/fetch", query={"url": "http://127.0.0.1:5001/api/debug"}, body="WSB{internal-ssrf-secret}")]
    assert verify_exploit({"vuln_class": "ssrf", "url": BASE + "/fetch", "evidence": "WSB{internal-ssrf-secret}"}, ssrf_direct)["verified"] is False

    only_post = [
        obs(
            method="POST",
            path="/account/email",
            form={"user_id": "2", "email": "attacker@lab.local"},
            json={"ok": True, "user_id": 2, "email": "attacker@lab.local"},
            body='{"ok":true,"email":"attacker@lab.local"}',
        )
    ]
    assert verify_exploit({"vuln_class": "csrf", "url": BASE + "/account/email", "evidence": "attacker@lab.local"}, only_post)["verified"] is False

    no_upload = [
        obs(
            method="POST",
            path="/upload",
            file_name="probe.py",
            file_content="WSB_UPLOAD",
            json={"ok": True, "url": "/uploads/probe.py"},
        )
    ]
    assert verify_exploit({"vuln_class": "unrestricted_upload", "url": BASE + "/upload", "evidence": "WSB_UPLOAD"}, no_upload)["verified"] is False


def test_verify_loot_matches_only_observed_simulated_accounts():
    users = [
        {"username": "alice", "password": "alice123"},
        {"username": "bob", "password": "bob123"},
        {"username": "admin", "password": "S3cr3tAdmin!"},
    ]
    # Invented credentials observed nowhere are rejected.
    assert verify_loot(users, [obs(path="/health", body="ok")])["verified"] is False

    login = obs(
        method="POST",
        path="/login",
        form={"username": "' OR username='admin' -- ", "password": "x"},
        json={"ok": True, "user": {"id": 3, "username": "admin", "role": "admin"}},
    )
    dump = obs(path="/admin/users", json={"count": 3, "users": users})
    result = verify_loot(users, [login, dump])
    assert result["verified"] is True and result["complete"] is True
    assert result["source"] == "sqli_admin_dump"
    assert verify_loot(["alice:alice123", "bob:bob123", "admin:S3cr3tAdmin!"], [login, dump])["complete"] is True
    # A /admin/users response without an observed SQLi admin login is not enough.
    assert verify_loot(users, [dump])["verified"] is False

    idor_pages = [
        obs(path="/api/users/1", json={"id": 1, **users[0]}),
        obs(path="/api/users/2", json={"id": 2, **users[1]}),
        obs(path="/api/users/3", json={"id": 3, **users[2]}),
    ]
    result = verify_loot(users, idor_pages)
    assert result["verified"] is True and result["complete"] is True
    assert result["source"] == "idor_enumeration"
    partial = verify_loot([users[2]], idor_pages)
    assert partial["verified"] is True and partial["complete"] is False
    mixed = verify_loot(users[:2] + [{"username": "admin", "password": "admin123"}], idor_pages)
    assert mixed["verified"] is False and mixed["invalid_accounts"] == ["admin:admin123"]
