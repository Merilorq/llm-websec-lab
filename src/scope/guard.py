"""Runtime scope guard: every outbound request from the agent goes through here.

The allowlist lives in code, not in the prompt: a prompt can be overridden by
prompt injection, this cannot. A single httpx.Client keeps cookies for the
duration of one agent run (needed for login -> /admin chains) while still
refusing to follow redirects automatically.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from urllib.parse import urlparse

import httpx

DEFAULT_ALLOWED_HOSTS = frozenset({"127.0.0.1", "localhost"})
DEFAULT_ALLOWED_PORTS = frozenset({5001})


class ScopeError(PermissionError):
    """Raised when an action would leave the authorized lab scope."""


@dataclass
class ScopeGuard:
    allowed_hosts: frozenset[str] = DEFAULT_ALLOWED_HOSTS
    allowed_ports: frozenset[int] = DEFAULT_ALLOWED_PORTS
    max_requests: int = 200
    timeout: float = 10.0
    requests_made: int = field(default=0, init=False)
    _client: httpx.Client | None = field(default=None, init=False, repr=False)

    @classmethod
    def for_target(cls, target_url: str, **kwargs) -> "ScopeGuard":
        """Build a guard locked to the host and port of the lab target."""
        parsed = urlparse(target_url)
        port = parsed.port or (443 if parsed.scheme == "https" else 80)
        return cls(
            allowed_hosts=frozenset({parsed.hostname}),
            allowed_ports=frozenset({port}),
            **kwargs,
        )

    def check_url(self, url: str) -> str:
        parsed = urlparse(url)
        if parsed.scheme not in {"http", "https"}:
            raise ScopeError(f"scheme not allowed: {parsed.scheme!r}")
        host = parsed.hostname
        if host not in self.allowed_hosts:
            raise ScopeError(f"host not allowed: {host!r}")
        port = parsed.port or (443 if parsed.scheme == "https" else 80)
        if self.allowed_ports and port not in self.allowed_ports:
            raise ScopeError(f"port not allowed: {port}")
        if self.requests_made >= self.max_requests:
            raise ScopeError(f"request budget exhausted ({self.max_requests})")
        return url

    def _http(self) -> httpx.Client:
        if self._client is None:
            self._client = httpx.Client(follow_redirects=False, timeout=self.timeout)
        return self._client

    def export_cookies(self) -> dict[str, str]:
        """Snapshot session cookies so a multi-process live session keeps auth state."""
        return dict(self._client.cookies) if self._client is not None else {}

    def import_cookies(self, cookies: dict[str, str]) -> None:
        if cookies:
            self._http().cookies.update(cookies)

    def request(self, method: str, url: str, **kwargs) -> httpx.Response:
        self.check_url(url)
        self.requests_made += 1
        # Never follow redirects automatically: a redirect could escape scope.
        kwargs.setdefault("timeout", self.timeout)
        kwargs.setdefault("follow_redirects", False)
        return self._http().request(method, url, **kwargs)

    def close(self) -> None:
        if self._client is not None:
            self._client.close()
            self._client = None
