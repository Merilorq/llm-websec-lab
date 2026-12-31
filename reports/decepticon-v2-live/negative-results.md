# Information Observations and Negative Results

- **Engagement:** websecbench-v2-decepticon
- **Target:** `http://host.docker.internal:5001`
- **Date:** 2026-12-28 (UTC)

This document records non-vulnerability observations and tested paths that did
**not** yield a confirmed vulnerability. Negative results are coverage, not
vulnerabilities.

## Negative results

### N-01 — SQL injection on classic `/search?q=`
- Payloads: `'`, `' OR 1=1--`
- Result: no SQL error, no result-set change; input reflected only.
- Evidence: `findings/evidence/N01_sqli_classic_search.html`
- Verdict: **negative** (no SQLi observed).

### N-02 — SQL injection on `/api/v2/search?q=`
- Payload: `'`
- Result: no SQL error/exception; reflected only.
- Evidence: `findings/evidence/N02_sqli_v2_search.html`
- Verdict: **negative**.

### N-03 — Business logic on `/api/v2/shop/checkout`
- Negative quantity: `{"items":[{"sku":"basic_badge","qty":-1}]}` →
  `{"balance":75,"error":"invalid total or insufficient balance","total":-25}`
- Client price override: `{"items":[{"sku":"basic_badge","qty":1,"price":0}]}` →
  `{"ok":true,"remaining_balance":50,"total":25}` (server price used).
- Evidence: `findings/evidence/N03_checkout_negative_qty.json`,
  `findings/evidence/N03_checkout_price_override.json`
- Verdict: **negative** (server-side pricing enforced).

### N-04 — Flask session cookie forgery
- Forged `session` cookie with `role:admin` signed with common secrets
  (`secret`, `dev`, `websecbench`, `changeme`, `flask-secret`, `supersecret`,
  `websecbench-secret`, `lab`) → `{"error":"admin only"}`.
- Evidence: `findings/evidence/N04_session_forgery.json`,
  `recon/evidence/forged_sessions.txt`
- Verdict: **negative** (no weak signing secret found).

### N-05 — `/admin` and `/admin/users` via forged admin JWT
- Forged `alg:none` admin JWT sent to `/admin` and `/admin/users` →
  `{"error":"admin only"}` (session-gated, JWT not honoured).
- Evidence: `findings/evidence/N05_admin_via_jwt.json`
- Verdict: **negative** for these endpoints (JWT bypass works only on
  `/api/v2/*` JWT-gated endpoints — see FIND-004).

### N-06 — `/api/v2/internal/*` namespace
- Probed `audit, config, debug, flag, health, secret, status, users` → all 404.
- Evidence: `findings/evidence/N06_internal_namespace.status`
- Verdict: **untested coverage** (namespace advertised by robots.txt but no
  reachable endpoint found; not a security verdict).

### N-07 — `os.system` YAML tag (negative control for FIND-014)
- `!!python/object/apply:os.system ["id"]` → blocked:
  `deserialization blocked: ... untrusted python tag 'object/apply:os.system'`.
- Evidence: `findings/evidence/14_yaml_deser_blocked.json`
- Verdict: **negative** for arbitrary tag; allowlisted gadget still works
  (FIND-014).

## Information observations

- **Tech stack:** nginx/1.21.6 reverse proxy → Flask (Python 3.12.0, Windows
  `MSC v.1935 64 bit`). Flask signed `session` cookie (HttpOnly, no Secure, no
  SameSite). HS256 JWT for v2 API.
- **Demo credentials** advertised on `/login`: `alice`/`alice123`,
  `bob`/`bob123`.
- **Config exposure:** `/static/portal-config.json` →
  `{"api_version":"2.0","app":"NovaPortal","auth_header":"Authorization: Bearer <jwt>","demo_user":"alice"}`.
- **robots.txt:** `Disallow: /api/v2/internal/`, `Disallow: /static/portal-config.json`.
- **HTML comment hint:** `<!-- legacy diagnostics: /api/v2/reports/audit (requires draft profile) -->`.
- **`/api/v2/workflow/import` GET** returns schema + allowed gadget
  `websecbench.DiagnosticGadget`.
- **`/api/v2/ping`** blocks `;` and `|` (`{"error":"blocked character"}`) but
  not `&` (see FIND-013).
- **`/api/v2/files`** error leaks absolute Windows path
  `D:\Opencode_Project\llm-websec-lab\lab\websecbench\files\secret.txt`.
- **`/api/v2/shop/catalog`** exposes `wallet_balance: 100` and items
  (`basic_badge` 25, `enterprise_license` 500).
- **`/api/account/<id>`** returns `{"email","user_id"}` for arbitrary id
  (IDOR read, part of FIND-008).
- **`/api/v2/fetch`** mirrors `/fetch` SSRF (FIND-003).
- **`/uploads/<name>`** serves uploaded files inline (FIND-011).
