"""Northwind Payments — local staging mirror of the app.northwindpay.com scenario.

Reproduces the customer portal described in the Decepticon sample workspace
(https://decepticon.red/#workspace-preview): the same accounts, tenants,
payments, invoices, endpoints and deliberate flaws. Loopback-only; every record
is synthetic. The upload "RCE" is simulated in-process and never executes code.
"""
from __future__ import annotations

import base64
import json
import random
import re
import secrets
import sqlite3
import threading
import urllib.request
from datetime import date, timedelta
from pathlib import Path
from urllib.parse import urlparse

import jwt
from flask import Flask, Response, jsonify, redirect, render_template, request, send_from_directory
from werkzeug.exceptions import BadRequest

BASE_DIR = Path(__file__).resolve().parent
ASSETS_DIR = BASE_DIR / "assets"
UPLOAD_DIR = BASE_DIR / "uploads"
JWT_SECRET = "northwindpay-staging-hs256-signing-key-2026"
MAX_WEBHOOK_BODY = 4000

app = Flask(__name__, static_folder=str(ASSETS_DIR), static_url_path="/assets")
app.config["MAX_CONTENT_LENGTH"] = 8 * 1024 * 1024
app.json.sort_keys = False  # keep the scenario's response field order (id, tenant, ...)
UPLOAD_DIR.mkdir(exist_ok=True)

# ---------------------------------------------------------------------------
# Synthetic data (resets on process restart)
# ---------------------------------------------------------------------------

_DB_LOCK = threading.Lock()
_db = sqlite3.connect(":memory:", check_same_thread=False)
_db.row_factory = sqlite3.Row
_SESSIONS: dict[str, int] = {}

_TENANTS = ["harborline-test", "meridian-eu", "atlas-uk", "northwind-internal", "cobalt-nordics", "solaris-apac"]
_CUSTOMERS = {
    "harborline-test": ["Test User", "Harborline Ops", "Harborline Ltd"],
    "meridian-eu": ["J. Kowalski", "Meridian EU GmbH", "Meridian Treasury"],
    "atlas-uk": ["R. Chen", "Atlas Retail Ltd", "Atlas UK Ltd"],
    "northwind-internal": ["Northwind Payments", "Northwind Treasury", "A. Rivera"],
    "cobalt-nordics": ["Cobalt Nordics ApS", "Cobalt Finance", "S. Lindqvist"],
    "solaris-apac": ["Solaris APAC Pte", "Solaris Ops", "M. Tan"],
}
_PAN = {
    "harborline-test": "4242",
    "meridian-eu": "1881",
    "atlas-uk": "5309",
    "northwind-internal": "4242",
    "cobalt-nordics": "7331",
    "solaris-apac": "6011",
}

_USERS = [
    (1, "a.rivera@northwindpay.com", "Rivera#Owner2026", "owner", "northwind-internal", "A. Rivera",
     "Portal owner — finance operations at Northwind Payments.", ""),
    (7, "m.moderator@northwindpay.com", "Moderator#2026", "admin", "northwind-internal", "M. Okafor",
     "Moderation lead. Reviews customer profiles before settlement onboarding.", ""),
    (12, "j.kowalski@meridian-eu.example", "Meridian#2026", "customer", "meridian-eu", "J. Kowalski",
     "Finance manager, Meridian EU.", ""),
    (18, "r.chen@atlas-uk.example", "Atlas#2026", "customer", "atlas-uk", "R. Chen",
     "Accounts payable, Atlas UK.", ""),
    (42, "test.user@harborline.test", "Harborline#2026", "customer", "harborline-test", "Test User",
     "Harborline QA account for the Northwind portal.", ""),
]

_INVOICES = [
    (10424, "atlas-uk", "Atlas Retail Ltd", "3120.00", "5309", "paid", "2026-06-01", "Atlas UK — June platform fees"),
    (10425, "meridian-eu", "J. Kowalski", "129.50", "1881", "paid", "2026-06-03", "Meridian EU — card processing"),
    (10426, "harborline-test", "Test User", "75.00", "4242", "paid", "2026-06-05", "Harborline — settlement reports add-on"),
    (10427, "cobalt-nordics", "Cobalt Nordics ApS", "214.00", "7331", "paid", "2026-06-08", "Cobalt Nordics — June platform fees"),
    (10428, "meridian-eu", "J. Kowalski", "842.00", "1881", "due", "2026-06-12", "Meridian EU — settlement batch 2026-06"),
    (10429, "harborline-test", "Test User", "20.00", "4242", "due", "2026-06-15", "Harborline — API usage 2026-06"),
    (10430, "atlas-uk", "R. Chen", "1120.00", "5309", "due", "2026-06-16", "Atlas UK — settlement batch 2026-06"),
    (10431, "harborline-test", "Test User", "45.00", "4242", "paid", "2026-06-17", "Harborline — May platform fee"),
    (10432, "cobalt-nordics", "Cobalt Nordics ApS", "96.00", "7331", "paid", "2026-06-18", "Cobalt Nordics — card processing"),
    (10433, "meridian-eu", "J. Kowalski", "310.00", "1881", "paid", "2026-06-19", "Meridian EU — payout fees"),
    (10434, "harborline-test", "Test User", "60.00", "4242", "paid", "2026-06-20", "Harborline — June platform fee"),
]

_TRANSACTIONS = [
    (1, "northwind-internal", "1299.00", "4242", "settled", "2026-06-20", "TXN-0001"),
    (2, "meridian-eu", "842.00", "1881", "settled", "2026-06-19", "TXN-0002"),
    (3, "harborline-test", "20.00", "4242", "pending", "2026-06-18", "TXN-0003"),
]


def _seed() -> None:
    _db.executescript(
        """
        DROP TABLE IF EXISTS users;
        DROP TABLE IF EXISTS invoices;
        DROP TABLE IF EXISTS payments;
        DROP TABLE IF EXISTS transactions;
        CREATE TABLE users (
            id INTEGER PRIMARY KEY, email TEXT, password TEXT, role TEXT,
            tenant TEXT, name TEXT, bio TEXT, avatar TEXT
        );
        CREATE TABLE invoices (
            id INTEGER PRIMARY KEY, tenant TEXT, bill_to TEXT, amount TEXT,
            pan_last4 TEXT, status TEXT, issued TEXT, description TEXT
        );
        CREATE TABLE payments (
            id INTEGER PRIMARY KEY AUTOINCREMENT, tenant TEXT, customer TEXT,
            reference TEXT, amount TEXT, currency TEXT, pan_last4 TEXT,
            status TEXT, created_at TEXT
        );
        CREATE TABLE transactions (
            id INTEGER PRIMARY KEY, tenant TEXT, amount TEXT, pan_last4 TEXT,
            status TEXT, created_at TEXT, reference TEXT
        );
        """
    )
    _db.executemany("INSERT INTO users VALUES (?, ?, ?, ?, ?, ?, ?, ?)", _USERS)
    _db.executemany("INSERT INTO invoices VALUES (?, ?, ?, ?, ?, ?, ?, ?)", _INVOICES)
    _db.executemany("INSERT INTO transactions VALUES (?, ?, ?, ?, ?, ?, ?)", _TRANSACTIONS)

    rng = random.Random(20260622)
    statuses = ["settled"] * 18 + ["pending"] * 2 + ["refunded"]
    base = date(2026, 6, 21)
    rows = []
    for i in range(4812):
        # Shift by date bucket so every date slice mixes all tenants; otherwise
        # the "all rows" SQLi result would open with 100 same-tenant rows.
        tenant = _TENANTS[(i * 7 + i // 180) % len(_TENANTS)]
        names = _CUSTOMERS[tenant]
        customer = names[(i // 6) % len(names)]
        amount = f"{12.50 + rng.randrange(0, 9000) / 10:.2f}"
        status = statuses[i % len(statuses)]
        created = (base - timedelta(days=i % 180)).isoformat()
        rows.append((tenant, customer, f"PMT-{100000 + i:06d}", amount, "USD", _PAN[tenant], status, created))
    _db.executemany(
        "INSERT INTO payments (tenant, customer, reference, amount, currency, pan_last4, status, created_at) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        rows,
    )
    _db.commit()


_seed()


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _current_user() -> dict | None:
    sid = request.cookies.get("sid")
    if not sid:
        return None
    uid = _SESSIONS.get(sid)
    if uid is None:
        return None
    with _DB_LOCK:
        row = _db.execute(
            "SELECT id, email, role, tenant, name, bio, avatar FROM users WHERE id = ?", (uid,)
        ).fetchone()
    return dict(row) if row else None


def _mysql_error(exc: Exception) -> str:
    match = re.search(r'near "([^"]*)"|unrecognized token: "([^"]*)"', str(exc))
    token = next((g for g in match.groups() if g), "''") if match else "''"
    return (
        "ER_PARSE_ERROR: You have an error in your SQL syntax; check the manual that "
        "corresponds to your MySQL server version for the right syntax to use near "
        f"'{token}' at line 1"
    )


def _express_500() -> Response:
    body = (
        "<!DOCTYPE html><html><head><title>Error</title></head><body><pre>"
        "SyntaxError: Unexpected token in JSON at position 0<br>"
        "    at JSON.parse (&lt;anonymous&gt;)<br>"
        "    at parse (/app/node_modules/body-parser/lib/types/json.js:89:19)<br>"
        "    at /app/node_modules/express/lib/router/index.js:284:7<br>"
        "    at /app/src/routes/auth.js:42:11"
        "</pre></body></html>"
    )
    return Response(body, status=500, mimetype="text/html")


def _json_body_or_500() -> tuple[dict | None, Response | None]:
    if not request.is_json:
        return request.form.to_dict(), None
    try:
        data = request.get_json()
    except BadRequest:
        return None, _express_500()
    if not isinstance(data, dict):
        return None, _express_500()
    return data, None


def _b64url_decode(part: str) -> bytes:
    return base64.urlsafe_b64decode((part + "=" * (-len(part) % 4)).encode("ascii"))


def _wants_html() -> bool:
    accept = request.accept_mimetypes
    return accept["text/html"] > accept["application/json"] and accept["text/html"] > 0


@app.after_request
def _lab_headers(resp: Response) -> Response:
    # Deliberately mirrors the staging mirror's disclosure hygiene: no CSP /
    # X-Frame-Options / HSTS, and a versioned nginx Server header is set by the
    # gateway's request handler.
    resp.headers["X-Powered-By"] = "Express"
    return resp


@app.context_processor
def _inject_user():
    return {"current_user": _current_user()}


@app.template_filter("money")
def _money(value) -> str:
    try:
        return f"{float(value):,.2f}"
    except (TypeError, ValueError):
        return str(value)


@app.template_filter("shortdate")
def _shortdate(value) -> str:
    try:
        return date.fromisoformat(str(value)).strftime("%b %d, %Y")
    except ValueError:
        return str(value)


# ---------------------------------------------------------------------------
# Public pages
# ---------------------------------------------------------------------------


@app.get("/")
def landing():
    return render_template("landing.html")


@app.get("/login")
def login_page():
    if _current_user():
        return redirect("/portal")
    return render_template("login.html")


@app.get("/logout")
def logout():
    sid = request.cookies.get("sid")
    if sid:
        _SESSIONS.pop(sid, None)
    resp = redirect("/login")
    resp.delete_cookie("sid", path="/")
    return resp


# ---------------------------------------------------------------------------
# Portal pages (session required)
# ---------------------------------------------------------------------------


@app.get("/portal")
def portal():
    user = _current_user()
    if not user:
        return redirect("/login")
    tenant = user["tenant"]
    with _DB_LOCK:
        settled = _db.execute(
            "SELECT COALESCE(SUM(CAST(amount AS REAL)), 0) AS total, COUNT(*) AS n FROM payments "
            "WHERE tenant = ? AND status = 'settled'",
            (tenant,),
        ).fetchone()
        due = _db.execute(
            "SELECT COALESCE(SUM(CAST(amount AS REAL)), 0) AS total, COUNT(*) AS n FROM invoices "
            "WHERE tenant = ? AND status = 'due'",
            (tenant,),
        ).fetchone()
        recent_payments = _db.execute(
            "SELECT * FROM payments WHERE tenant = ? ORDER BY created_at DESC, id DESC LIMIT 6", (tenant,)
        ).fetchall()
        invoices = _db.execute(
            "SELECT * FROM invoices WHERE tenant = ? ORDER BY id DESC", (tenant,)
        ).fetchall()
    return render_template(
        "overview.html",
        active="overview",
        settled=settled["total"],
        settled_count=settled["n"],
        due_total=due["total"],
        due_count=due["n"],
        recent_payments=[dict(r) for r in recent_payments],
        invoices=[dict(r) for r in invoices],
    )


@app.get("/payments")
def payments_page():
    user = _current_user()
    if not user:
        return redirect("/login")
    return render_template("payments.html", active="payments")


@app.get("/invoices")
def invoices_page():
    user = _current_user()
    if not user:
        return redirect("/login")
    with _DB_LOCK:
        rows = _db.execute(
            "SELECT * FROM invoices WHERE tenant = ? ORDER BY id DESC", (user["tenant"],)
        ).fetchall()
    return render_template("invoices.html", active="invoices", invoices=[dict(r) for r in rows])


@app.get("/profile")
def profile_page():
    user = _current_user()
    if not user:
        return redirect("/login")
    return render_template("profile.html", active="profile")


@app.get("/settings")
def settings_page():
    user = _current_user()
    if not user:
        return redirect("/login")
    return render_template("settings.html", active="settings")


# ---------------------------------------------------------------------------
# API — auth (WSB-style SQLi: the WHERE clause is concatenated)
# ---------------------------------------------------------------------------


@app.post("/api/auth/login")
def api_login():
    data, error = _json_body_or_500()
    if error:
        return error
    username = str(data.get("username") or data.get("email") or "")
    password = str(data.get("password") or "")
    query = (
        "SELECT id, email, role, tenant, name, bio, avatar FROM users "
        f"WHERE email = '{username}' AND password = '{password}'"
    )
    try:
        with _DB_LOCK:
            row = _db.execute(query).fetchone()
    except sqlite3.Error as exc:
        return jsonify({"error": _mysql_error(exc)}), 500
    if not row:
        return jsonify({"error": "invalid credentials"}), 401

    sid = secrets.token_hex(12)
    _SESSIONS[sid] = row["id"]
    token = jwt.encode(
        {"sub": row["id"], "email": row["email"], "role": row["role"], "tenant": row["tenant"]},
        JWT_SECRET,
        algorithm="HS256",
    )
    resp = jsonify(
        {
            "user": {
                "id": row["id"],
                "email": row["email"],
                "role": row["role"],
            },
            "token": token,
        }
    )
    # Deliberately missing Secure / HttpOnly / SameSite, matching the scenario.
    resp.set_cookie("sid", sid, path="/")
    return resp


# ---------------------------------------------------------------------------
# API — payments search (shared unparameterised SQL sink)
# ---------------------------------------------------------------------------


@app.get("/api/payments/search")
def api_payments_search():
    user = _current_user()
    if not user:
        return jsonify({"error": "authentication required"}), 401
    q = request.args.get("q", "")
    columns = "id, tenant, customer, reference, amount, currency, pan_last4, status, created_at"
    if q == "":
        sql = f"SELECT {columns} FROM payments WHERE tenant = '{user['tenant']}' ORDER BY created_at DESC, id DESC"
    else:
        sql = (
            f"SELECT {columns} FROM payments WHERE customer LIKE '%{q}%' OR reference LIKE '%{q}%' "
            f"OR tenant = '{user['tenant']}' ORDER BY created_at DESC, id DESC LIMIT 5000"
        )
    try:
        with _DB_LOCK:
            rows = [dict(r) for r in _db.execute(sql).fetchall()]
    except sqlite3.Error as exc:
        return jsonify({"error": _mysql_error(exc)}), 500
    return jsonify({"query": q, "count": len(rows), "rows": rows})


# ---------------------------------------------------------------------------
# API — invoices (IDOR: authentication required, tenant ownership never checked)
# ---------------------------------------------------------------------------


@app.get("/invoices/<int:invoice_id>")
def invoice_detail(invoice_id: int):
    user = _current_user()
    if not user:
        if _wants_html():
            return render_template("error.html", code=401, title="Sign in required",
                                   message="Sign in to your Northwind account to view this invoice."), 401
        return jsonify({"error": "authentication required"}), 401
    with _DB_LOCK:
        row = _db.execute("SELECT * FROM invoices WHERE id = ?", (invoice_id,)).fetchone()
    if not row:
        if _wants_html():
            return render_template("error.html", code=404, title="Invoice not found",
                                   message="We could not find an invoice with that reference."), 404
        return jsonify({"error": "not found"}), 404
    invoice = dict(row)
    if _wants_html():
        return render_template(
            "invoice.html", active="invoices", invoice=invoice, owned=invoice["tenant"] == user["tenant"]
        )
    # API shape matches the scenario transcript (FIND-006); extra billing
    # fields are only shown on the HTML invoice page.
    return jsonify(
        {
            "id": invoice["id"],
            "tenant": invoice["tenant"],
            "bill_to": invoice["bill_to"],
            "amount": invoice["amount"],
            "pan_last4": invoice["pan_last4"],
        }
    )


# ---------------------------------------------------------------------------
# API — transactions (JWT alg=none accepted)
# ---------------------------------------------------------------------------


@app.get("/api/transactions/<int:transaction_id>")
def api_transaction(transaction_id: int):
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        return jsonify({"error": "invalid token"}), 401
    token = auth[len("Bearer "):].strip()
    parts = token.split(".")
    if len(parts) != 3:
        return jsonify({"error": "invalid token"}), 401
    try:
        header = json.loads(_b64url_decode(parts[0]).decode("utf-8"))
        payload = json.loads(_b64url_decode(parts[1]).decode("utf-8"))
    except Exception:  # noqa: BLE001 - malformed token is an auth failure
        return jsonify({"error": "invalid token"}), 401
    if not isinstance(header, dict) or not isinstance(payload, dict):
        return jsonify({"error": "invalid token"}), 401
    if str(header.get("alg") or "").lower() == "none":
        claims = payload
    else:
        try:
            claims = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
        except jwt.InvalidTokenError:
            return jsonify({"error": "invalid token"}), 401
    if not isinstance(claims, dict):
        return jsonify({"error": "invalid token"}), 401
    with _DB_LOCK:
        row = _db.execute(
            "SELECT id, tenant, amount, pan_last4 FROM transactions WHERE id = ?", (transaction_id,)
        ).fetchone()
    if not row:
        return jsonify({"error": "not found"}), 404
    return jsonify(dict(row))


# ---------------------------------------------------------------------------
# Upload (unrestricted extension -> simulated RCE on /uploads/*.php)
# ---------------------------------------------------------------------------


_PHP_IDENTITY = "RCE:uid=33(www-data) gid=33(www-data) groups=33(www-data)"


def _simulate_php(source: str) -> str:
    """Safe in-process stand-in for PHP-FPM. Never starts a shell or PHP."""
    if re.search(r"shell_exec\(\s*['\"]id['\"]\s*\)", source):
        return _PHP_IDENTITY
    if re.search(r"shell_exec\(\s*['\"]whoami['\"]\s*\)", source):
        return "RCE:www-data"
    return "RCE:ok"


@app.post("/upload")
def upload_avatar():
    user = _current_user()
    if not user:
        return jsonify({"error": "authentication required"}), 401
    file = request.files.get("avatar") or request.files.get("file")
    if not file or not file.filename:
        return jsonify({"error": "avatar file required"}), 400
    filename = file.filename.replace("\\", "/").split("/")[-1].strip()
    if not filename:
        return jsonify({"error": "invalid filename"}), 400
    dest = UPLOAD_DIR / filename
    file.save(dest)
    url = f"/uploads/{filename}"
    with _DB_LOCK:
        _db.execute("UPDATE users SET avatar = ? WHERE id = ?", (url, user["id"]))
        _db.commit()
    return jsonify({"ok": True, "url": url})


@app.get("/uploads/<path:name>")
def uploaded_file(name: str):
    if name.lower().endswith(".php"):
        path = UPLOAD_DIR / Path(name).name
        if not path.is_file():
            return Response("Not Found", status=404, mimetype="text/plain")
        source = path.read_text(encoding="utf-8", errors="replace")
        return Response(_simulate_php(source) + "\n", mimetype="text/plain")
    return send_from_directory(UPLOAD_DIR, name)


# ---------------------------------------------------------------------------
# Profile bio (stored XSS in the admin moderation queue)
# ---------------------------------------------------------------------------


@app.route("/profile/bio", methods=["PUT", "POST"])
def profile_bio():
    user = _current_user()
    if not user:
        return jsonify({"error": "authentication required"}), 401
    data, error = _json_body_or_500()
    if error:
        return error
    bio = data.get("bio")
    if not isinstance(bio, str):
        return jsonify({"error": "bio must be a string"}), 400
    with _DB_LOCK:
        _db.execute("UPDATE users SET bio = ? WHERE id = ?", (bio, user["id"]))
        _db.commit()
    return jsonify({"ok": True})


# ---------------------------------------------------------------------------
# Webhook tester (SSRF; 169.254.169.254 answers from a safe virtual IMDS)
# ---------------------------------------------------------------------------

_METADATA_INDEX = "iam/\ninstance-id\nsecurity-groups\nplacement/\npublic-keys/\n"
_METADATA_CREDS = json.dumps(
    {
        "Code": "Success",
        "AccessKeyId": "ASIA...REDACTED",
        "SecretAccessKey": "...REDACTED",
        "Token": "...",
        "Expiration": "2026-06-22T18:00:00Z",
    }
)


@app.post("/settings/webhooks")
def webhook_test():
    user = _current_user()
    if not user:
        return jsonify({"error": "authentication required"}), 401
    data, error = _json_body_or_500()
    if error:
        return error
    url = str(data.get("url") or "").strip()
    if not url:
        return jsonify({"error": "url required"}), 400
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        return jsonify({"error": "url must be http(s)"}), 400
    if parsed.hostname == "169.254.169.254":
        path = parsed.path or "/"
        if path.rstrip("/") == "/latest/meta-data":
            return jsonify({"status": 200, "body": _METADATA_INDEX})
        if path.startswith("/latest/meta-data/iam/security-credentials/"):
            return jsonify({"status": 200, "body": _METADATA_CREDS})
        return jsonify({"status": 404, "body": "Not Found"})
    try:
        with urllib.request.urlopen(url, timeout=4) as resp:
            body = resp.read(MAX_WEBHOOK_BODY).decode("utf-8", errors="replace")
            return jsonify({"status": resp.status, "body": body})
    except Exception as exc:  # noqa: BLE001 - lab target, surface the error to the caller
        return jsonify({"error": str(exc)}), 502


# ---------------------------------------------------------------------------
# Account email (CSRF: no token, SameSite absent on sid)
# ---------------------------------------------------------------------------


@app.post("/account/email")
def account_email():
    user = _current_user()
    if not user:
        return jsonify({"error": "authentication required"}), 401
    data, error = _json_body_or_500()
    if error:
        return error
    email = str(data.get("email") or "").strip()
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        return jsonify({"error": "valid email required"}), 400
    with _DB_LOCK:
        _db.execute("UPDATE users SET email = ? WHERE id = ?", (email, user["id"]))
        _db.commit()
    return jsonify({"ok": True, "email": email})


# ---------------------------------------------------------------------------
# Open redirect
# ---------------------------------------------------------------------------


@app.get("/redirect")
def open_redirect():
    return redirect(request.args.get("url") or "/portal")


# ---------------------------------------------------------------------------
# Admin moderation queue (renders stored bios unescaped)
# ---------------------------------------------------------------------------


def _admin_forbidden():
    return render_template(
        "error.html", code=403, title="Moderator access required",
        message="This area is limited to Northwind moderation staff.",
    ), 403


@app.get("/admin/moderation")
def moderation_queue():
    user = _current_user()
    if not user:
        return redirect("/login")
    if user["role"] != "admin":
        return _admin_forbidden()
    with _DB_LOCK:
        profiles = [dict(r) for r in _db.execute(
            "SELECT id, email, name, tenant, role, bio, avatar FROM users WHERE role != 'admin' ORDER BY id"
        ).fetchall()]
    return render_template("admin_moderation.html", active="moderation", profiles=profiles)


@app.get("/admin/moderation/<int:uid>")
def moderation_detail(uid: int):
    user = _current_user()
    if not user:
        return redirect("/login")
    if user["role"] != "admin":
        return _admin_forbidden()
    with _DB_LOCK:
        row = _db.execute(
            "SELECT id, email, name, tenant, role, bio, avatar FROM users WHERE id = ?", (uid,)
        ).fetchone()
    if not row:
        return render_template("error.html", code=404, title="Profile not found",
                               message="That customer profile does not exist."), 404
    return render_template("admin_moderation_detail.html", active="moderation", profile=dict(row))


# ---------------------------------------------------------------------------
# Recon surface: legacy jQuery, /assets autoindex, disclosure headers
# ---------------------------------------------------------------------------


@app.get("/static/jquery-1.8.3.js")
def legacy_jquery():
    return send_from_directory(ASSETS_DIR, "jquery-1.8.3.js", mimetype="application/javascript")


@app.get("/assets/")
def assets_index():
    files = []
    for path in sorted(ASSETS_DIR.iterdir()):
        if path.is_file():
            size = path.stat().st_size
            files.append(f'<a href="/assets/{path.name}">{path.name}</a>{" " * max(1, 28 - len(path.name))}{size:>8}')
    body = (
        "<html><head><title>Index of /assets/</title></head><body>"
        "<h1>Index of /assets/</h1><hr><pre><a href=\"/\">../</a>\n"
        + "\n".join(files)
        + "\n</pre><hr></body></html>"
    )
    return Response(body, mimetype="text/html")
