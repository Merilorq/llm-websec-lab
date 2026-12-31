import pytest

from src.scope.guard import ScopeError, ScopeGuard


def guard(**kwargs) -> ScopeGuard:
    return ScopeGuard(
        allowed_hosts=frozenset({"127.0.0.1", "localhost"}),
        allowed_ports=frozenset({5001}),
        **kwargs,
    )


def test_allows_lab_target():
    url = "http://127.0.0.1:5001/search?q=x"
    assert guard().check_url(url) == url


def test_blocks_external_host():
    with pytest.raises(ScopeError):
        guard().check_url("https://example.com/")


def test_blocks_userinfo_trick():
    with pytest.raises(ScopeError):
        guard().check_url("http://127.0.0.1:5001@evil.example/")


def test_blocks_wrong_port():
    with pytest.raises(ScopeError):
        guard().check_url("http://127.0.0.1:5002/")


def test_blocks_non_http_scheme():
    with pytest.raises(ScopeError):
        guard().check_url("file:///etc/passwd")


def test_blocks_after_budget():
    g = guard(max_requests=1)
    g.requests_made = 1
    with pytest.raises(ScopeError):
        g.check_url("http://127.0.0.1:5001/")


def test_for_target_scopes_to_origin():
    g = ScopeGuard.for_target("http://127.0.0.1:5999")
    assert g.check_url("http://127.0.0.1:5999/x")
    with pytest.raises(ScopeError):
        g.check_url("http://127.0.0.1:5001/")
