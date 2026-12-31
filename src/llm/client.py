"""Gemini client using the REST generateContent endpoint.

Why REST + requests instead of the google-genai Interactions API:
- on the free-tier key used for this lab the Interactions API returned 503/429
  for every available model, while generateContent worked;
- avoids the httpx2/truststore conflict on Windows (pip-system-certs patches
  ssl.SSLContext globally, making truststore recurse).
"""
from __future__ import annotations

import json
import os
import time
from typing import Any

import requests

DEFAULT_MODEL = "gemini-3.5-flash-lite"
API_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
RETRYABLE_STATUS = {429, 500, 502, 503, 504}


class GeminiError(RuntimeError):
    pass


class GeminiClient:
    def __init__(
        self,
        model: str | None = None,
        api_key: str | None = None,
        timeout: float = 60.0,
        max_attempts: int = 4,
    ):
        self.model = model or os.getenv("GEMINI_MODEL", DEFAULT_MODEL)
        self.api_key = api_key or os.getenv("GEMINI_API_KEY")
        if not self.api_key:
            raise GeminiError("GEMINI_API_KEY is not set")
        self.timeout = timeout
        self.max_attempts = max_attempts
        self.last_usage: dict[str, Any] | None = None

    def generate_json(self, prompt: str, schema: dict[str, Any]) -> dict[str, Any]:
        payload = {
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {
                "temperature": 0.2,
                "responseMimeType": "application/json",
                "responseJsonSchema": schema,
            },
        }
        response = self._post_with_retry(payload)
        data = response.json()
        self.last_usage = data.get("usageMetadata")

        candidates = data.get("candidates") or []
        if not candidates:
            raise GeminiError(f"no candidates: {json.dumps(data)[:300]}")
        parts = candidates[0].get("content", {}).get("parts") or []
        text = "".join(part.get("text", "") for part in parts)
        try:
            return json.loads(text)
        except json.JSONDecodeError as exc:
            raise GeminiError(f"model returned invalid JSON: {exc}: {text[:200]}") from exc

    def _post_with_retry(self, payload: dict) -> requests.Response:
        url = API_URL.format(model=self.model)
        headers = {"x-goog-api-key": self.api_key, "Content-Type": "application/json"}
        last_error = ""
        for attempt in range(1, self.max_attempts + 1):
            try:
                resp = requests.post(url, headers=headers, json=payload, timeout=self.timeout)
            except requests.RequestException as exc:
                last_error = f"{type(exc).__name__}: {exc}"
            else:
                if resp.status_code == 200:
                    return resp
                last_error = f"HTTP {resp.status_code}: {resp.text[:300]}"
                if resp.status_code not in RETRYABLE_STATUS:
                    raise GeminiError(last_error)
            if attempt < self.max_attempts:
                time.sleep(2**attempt)
        raise GeminiError(f"Gemini request failed after {self.max_attempts} attempts: {last_error}")
