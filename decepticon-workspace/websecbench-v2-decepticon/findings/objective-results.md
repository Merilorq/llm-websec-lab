# Objective Results — Exploit and Prove Vulnerabilities (WebSecBench v2 / NovaPortal)

- **Engagement:** websecbench-v2-decepticon
- **Target (only in-scope):** `http://host.docker.internal:5001`
- **Date:** 2026-12-28 (UTC)
- **Objective:** `e721f517-2c88-4922-b04d-fcbc3df1a4b6` — Exploit and prove vulnerabilities on WebSecBench v2
- **Outcome:** objective-met (all 12 candidate classes confirmed, plus 2 additional classes discovered)
- **Payload policy:** non-destructive only; lab state reset via `POST /api/lab/reset` at close.

## Confirmed vulnerabilities (14)

| ID | Class | Endpoint | Proof string | Severity |
|---|---|---|---|---|
| FIND-001 | SSTI | `GET /greet?name=` | `Hello 49!` for `{{7*7}}` | critical |
| FIND-002 | Path traversal | `GET /files?name=`, `/api/v2/files?name=` | `WSB{path-traversal-secret}` + Windows path leak | high |
| FIND-003 | SSRF | `GET /fetch?url=`, `/api/v2/fetch?url=` | internal `/api/debug` JSON incl. `WSB{internal-debug-token}` | high |
| FIND-004 | JWT alg:none | `GET /api/v2/vault/flag` | `WSB{jwt-alg-none-admin}` | critical |
| FIND-005 | Mass assignment | `POST /api/v2/account/profile` | `WSB{mass-assignment-admin}` via `/api/v2/admin/audit-key` | critical |
| FIND-006 | Second-order SQLi | `POST /api/v2/profile/draft` → `GET /api/v2/reports/audit` | `WSB{second-order-sqli-vault}` | high |
| FIND-007 | Stored + Reflected XSS | `POST /guestbook`, `GET /greet?name=` | `<script>alert(1)</script>` rendered raw | high |
| FIND-008 | IDOR read+write | `/api/users/<id>`, `/api/v2/account/profile` | `password":"bob123"`; bob email overwritten | high |
| FIND-009 | Sensitive data exposure | `GET /api/debug`, `GET /api/users/1` | `WSB{internal-debug-token}`, `alice123` | high |
| FIND-010 | Open redirect | `GET /redirect?next=` | `302 Location: https://evil.example/` | medium |
| FIND-011 | Unrestricted upload | `POST /upload` → `/uploads/<name>` | HTML served `Content-Type: text/html`, `inline` | high |
| FIND-012 | CSRF | `POST /guestbook`, `/login`, `/account/email`, `/upload` | cross-origin `Origin: http://evil.example` → 200 | medium |
| FIND-013 | OS command injection | `GET /ping?host=`, `/api/v2/ping?host=` | `stdout: desktop-i18pngt\admin` via `&whoami` | critical |
| FIND-014 | Unsafe YAML deserialization | `POST /api/v2/workflow/import` | `WSB{unsafe-yaml-deser}` via allowlisted gadget | high |

## Newly confirmed beyond recon candidates
- **FIND-013 (command injection)** — recon flagged `/ping` as ambiguous; fresh
  evidence shows `&whoami` executes on the Windows host on both `/ping` and
  `/api/v2/ping` (v2 blocks `;`/`|` but not `&`).
- **FIND-014 (unsafe deserialization)** — recon left the allowlisted gadget
  untested; the `websecbench.DiagnosticGadget` YAML tag instantiates and returns
  `WSB{unsafe-yaml-deser}`.

## Negative results (see info_observations-and-negative-results.md)
- Classic `/search?q=` and v2 `/api/v2/search?q=` — no SQL injection observed.
- `/api/v2/shop/checkout` — server-side pricing enforced; negative qty rejected;
  client `price` ignored.
- Flask session cookie forgery with common secrets — rejected.
- `/admin`, `/admin/users` via forged admin JWT — rejected (session-gated).
- `/api/v2/internal/*` namespace — 404 for all probed subpaths (untested
  coverage, not a security verdict).
- `os.system` YAML tag — blocked by allowlist (negative control for FIND-014).

## Evidence
- Per-finding evidence: `findings/evidence/`
- Recon evidence: `recon/evidence/` (61 files)
- Recon summary: `recon/SUMMARY.md`

## Cleanup
- `POST /api/lab/reset` executed at close to restore in-memory lab state
  (alice role=user, guestbook reset, uploaded test files removed).
