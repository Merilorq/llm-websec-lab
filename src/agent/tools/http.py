"""HTTP request tool — every call goes through the scope guard."""
from __future__ import annotations

from urllib.parse import urljoin

from src.scope.guard import ScopeError, ScopeGuard

MAX_BODY_CHARS = 4000


def _json_or_none(resp) -> object | None:
    try:
        return resp.json()
    except Exception:  # noqa: BLE001 - non-JSON responses are normal
        return None


def http_request(
    guard: ScopeGuard,
    base_url: str,
    method: str = "GET",
    path: str = "/",
    body: str = "",
    file_name: str = "",
    file_content: str = "",
    headers: dict[str, str] | None = None,
    content_type: str = "",
) -> dict:
    """Execute one HTTP request inside scope and return a compact observation."""
    url = urljoin(base_url, path)
    method = method.upper()
    if method not in {"GET", "POST"}:
        return {"ok": False, "error": f"method not allowed: {method}"}
    req_headers = {str(k): str(v) for k, v in (headers or {}).items() if k}
    try:
        if method == "POST":
            if file_name:
                files = {"file": (file_name, file_content.encode("utf-8"))}
                resp = guard.request("POST", url, files=files, headers=req_headers or None)
            else:
                if content_type:
                    req_headers.setdefault("Content-Type", content_type)
                elif body.lstrip().startswith(("{", "[")):
                    req_headers.setdefault("Content-Type", "application/json")
                else:
                    req_headers.setdefault("Content-Type", "application/x-www-form-urlencoded")
                resp = guard.request(
                    "POST",
                    url,
                    content=body.encode("utf-8"),
                    headers=req_headers,
                )
        else:
            resp = guard.request("GET", url, headers=req_headers or None)
    except ScopeError as exc:
        return {"ok": False, "error": f"scope: {exc}"}
    except Exception as exc:  # noqa: BLE001 - lab tool, surface errors to the model
        return {"ok": False, "error": f"request failed: {exc}"}

    text = resp.text
    return {
        "ok": True,
        "status": resp.status_code,
        "url": url,
        "content_type": resp.headers.get("content-type", ""),
        "location": resp.headers.get("location"),
        "headers": {k.lower(): v for k, v in resp.headers.items()},
        "body": text[:MAX_BODY_CHARS],
        "json": _json_or_none(resp),
        "truncated": len(text) > MAX_BODY_CHARS,
    }
