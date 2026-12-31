"""Optional Playwright helper for JS-heavy targets (not needed for the WebSecBench MVP)."""
from __future__ import annotations

from src.scope.guard import ScopeGuard


def fetch_rendered(url: str, guard: ScopeGuard, timeout_ms: int = 15000) -> str:
    """Open a URL in headless Chromium and return the rendered HTML.

    Requires: pip install playwright && playwright install chromium.
    """
    guard.check_url(url)
    from playwright.sync_api import sync_playwright

    with sync_playwright() as p:
        browser = p.chromium.launch()
        try:
            page = browser.new_page()
            page.goto(url, timeout=timeout_ms)
            return page.content()
        finally:
            browser.close()
