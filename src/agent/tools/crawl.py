"""Tiny same-origin link extractor for crawling the lab target."""
from __future__ import annotations

import re
from urllib.parse import urljoin, urlparse

_LINK_RE = re.compile(r"""(?:href|src|action)\s*=\s*["']([^"']+)["']""", re.IGNORECASE)


def extract_links(html: str, base_url: str) -> list[str]:
    """Return unique same-origin absolute URLs found in HTML attributes."""
    base_netloc = urlparse(base_url).netloc
    links: list[str] = []
    for raw in _LINK_RE.findall(html):
        url = urljoin(base_url, raw)
        if urlparse(url).netloc == base_netloc and url not in links:
            links.append(url)
    return links
