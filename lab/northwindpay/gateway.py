"""Loopback gateway on 127.0.0.1:5001.

Routes by Host header so one listener serves both labs:
  - app.northwindpay.com  -> Northwind Payments portal (mirror of the Decepticon sample)
  - anything else         -> existing WebSecBench lab (127.0.0.1:5001 unchanged)

The local alias (demo/local_alias.ps1) forwards 127.0.0.1:80 -> 127.0.0.1:5001,
so http://app.northwindpay.com reaches the Northwind app while all existing
ScopeGuard / WebSecBench scripts keep using http://127.0.0.1:5001.
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

from werkzeug.serving import WSGIRequestHandler, make_server

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from lab.northwindpay.app import app as northwind_app
from lab.websecbench.app import app as websecbench_app

NORTHWIND_HOSTS = {"app.northwindpay.com", "api.northwindpay.com", "portal.northwindpay.com"}


def select_app(host: str):
    name = (host or "").split(":", 1)[0].strip().lower()
    return northwind_app if name in NORTHWIND_HOSTS else websecbench_app


def dispatch(environ, start_response):
    return select_app(environ.get("HTTP_HOST", ""))(environ, start_response)


class _GatewayHandler(WSGIRequestHandler):
    # Single Server header for every response (Northwind's staging nginx look).
    server_version = "nginx/1.21.6"
    sys_version = ""


def main() -> None:
    if os.getenv("START_INTERNAL", "1") != "0":
        try:
            from lab.websecbench.internal_app import start_internal_server
        except ImportError:
            from internal_app import start_internal_server
        start_internal_server()
    server = make_server("127.0.0.1", 5001, dispatch, threaded=True, request_handler=_GatewayHandler)
    print("Northwind Payments + WebSecBench gateway on http://127.0.0.1:5001", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
