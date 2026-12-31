import json

import pytest

import src.llm.client as client_mod
from src.llm.client import GeminiClient, GeminiError


class FakeResp:
    def __init__(self, status, payload=None, text=""):
        self.status_code = status
        self._payload = payload
        self.text = text or json.dumps(payload or {})

    def json(self):
        return self._payload


def test_generate_json_retries_503_then_succeeds(monkeypatch):
    calls = []
    payload = {
        "candidates": [{"content": {"parts": [{"text": '{"ok": true}'}]}}],
        "usageMetadata": {"totalTokenCount": 5},
    }

    def fake_post(url, headers=None, json=None, timeout=None):
        calls.append(url)
        if len(calls) == 1:
            return FakeResp(503, {"error": {"message": "high demand"}})
        return FakeResp(200, payload)

    monkeypatch.setattr(client_mod.requests, "post", fake_post)
    monkeypatch.setattr(client_mod.time, "sleep", lambda seconds: None)

    client = GeminiClient(model="gemini-3.5-flash-lite", api_key="test-key")
    assert client.generate_json("prompt", {"type": "object"}) == {"ok": True}
    assert len(calls) == 2
    assert client.last_usage == {"totalTokenCount": 5}


def test_generate_json_400_raises_without_retry(monkeypatch):
    calls = []

    def fake_post(*args, **kwargs):
        calls.append(1)
        return FakeResp(400, {"error": {"message": "bad request"}})

    monkeypatch.setattr(client_mod.requests, "post", fake_post)
    client = GeminiClient(api_key="test-key")
    with pytest.raises(GeminiError):
        client.generate_json("prompt", {"type": "object"})
    assert len(calls) == 1
