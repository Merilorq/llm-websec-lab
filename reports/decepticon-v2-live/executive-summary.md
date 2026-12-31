# Executive Summary — WebSecBench v2 (NovaPortal)

- **Engagement:** websecbench-v2-decepticon
- **Target (only in-scope):** `http://host.docker.internal:5001`
- **Date:** 2026-12-28 (UTC)
- **Authorized window:** 2026-12-28T00:00:00Z → 2027-01-04T00:00:00Z
- **Full report:** `report/security-assessment-report.md`

## Risk posture: CRITICAL

The assessment confirmed **14 vulnerabilities, all independently verified**
(4 critical, 8 high, 2 medium). The application is a Flask app behind
nginx/1.21.6 on a Windows host. It is **not fit for any exposure beyond an
isolated lab**: an unauthenticated remote attacker can achieve full control of
the application host.

## Top critical findings

| ID | Finding | CVSS | Proof |
|---|---|---|---|
| FIND-013 | OS command injection in `/ping?host=` and `/api/v2/ping?host=` | 9.8 | `&whoami` → `desktop-i18pngt\admin` |
| FIND-001 | Server-side template injection in `/greet?name=` | 9.8 | `{{7*7}}` → `Hello 49!` |
| FIND-004 | JWT `alg:none` authentication bypass on `/api/v2/vault/flag` | 9.8 | forged admin token → `WSB{jwt-alg-none-admin}` |
| FIND-005 | Mass assignment of `role:admin` on `POST /api/v2/account/profile` | 9.1 | `/api/v2/admin/audit-key` → `WSB{mass-assignment-admin}` |

## High findings

| ID | Finding | CVSS |
|---|---|---|
| FIND-014 | Unsafe YAML deserialization via allowlisted gadget (`/api/v2/workflow/import`) | 8.8 |
| FIND-006 | Second-order SQL injection (profile draft → `/api/v2/reports/audit`) | 8.8 |
| FIND-003 | SSRF via `/fetch` and `/api/v2/fetch` | 8.6 |
| FIND-008 | IDOR read + write on user/account objects (plaintext password disclosure) | 8.2 |
| FIND-011 | Unrestricted file upload served inline (`/upload` → `/uploads/<name>`) | 8.1 |
| FIND-002 | Path traversal in `/files` and `/api/v2/files` | 7.5 |
| FIND-009 | Sensitive data exposure via `/api/debug` and `/api/users/<id>` | 7.5 |
| FIND-007 | Stored + reflected XSS in `/guestbook` and `/greet` | 7.1 |

## Medium findings

| ID | Finding | CVSS |
|---|---|---|
| FIND-012 | CSRF — state-changing endpoints accept cross-origin requests without tokens | 6.5 |
| FIND-010 | Open redirect via `/redirect?next=` | 6.1 |

## Recommended remediation priorities

**P0 — immediate (critical, full compromise)**
1. FIND-013 — remove shell invocation from `/ping` and `/api/v2/ping`; use an
   argument-vector API with a validated hostname/IP allowlist (`&` bypasses the
   current `;`/`|` block).
2. FIND-001 — never build templates from user input; pass `name` as a template
   variable with autoescaping enabled.
3. FIND-004 — reject `alg:none`; pin the expected algorithm and verify the
   signature against a server-side key.
4. FIND-005 — allowlist updatable profile fields; never bind `role`/`is_admin`
   from request input.

**P1 — high (data disclosure, integrity, code-execution primitives)**
5. FIND-014 — use `yaml.safe_load`; disallow `!!python/object` tags.
6. FIND-006 — parameterize all SQL, including values read from storage.
7. FIND-003 — allowlist schemes/hosts; block loopback and private ranges.
8. FIND-008 — derive the target user from the authenticated session/token;
   enforce object-level authorization; never return password fields.
9. FIND-011 — allowlist safe file types; store outside the web root; serve as
   `attachment` with a non-executable content type.
10. FIND-002 — canonicalise with `os.path.realpath` and verify containment.
11. FIND-009 — remove/gate `/api/debug`; never return secrets or password
    fields; hash passwords.
12. FIND-007 — HTML-escape all user-controlled output; apply a CSP.

**P2 — medium (phishing and cross-site state change)**
13. FIND-012 — require anti-CSRF tokens; validate Origin/Referer; set
    `SameSite=Lax/Strict` on session cookies.
14. FIND-010 — validate `next` against an allowlist of relative paths or
    trusted hosts.

## Coverage and cleanup

- **Negative results (coverage, not vulnerabilities):** classic and v2
  `/search` SQLi, `/api/v2/shop/checkout` business logic, Flask session cookie
  forgery, `/admin` via forged JWT, `os.system` YAML tag, and the
  `/api/v2/internal/*` namespace (untested coverage — all 404).
- **Cleanup:** lab state reset via `POST /api/lab/reset` at close; uploaded
  test files and created records reverted; no persistence or spawned workloads
  left behind.
- **Limitations:** lab instance only; non-destructive payloads only; full RCE
  chains not exercised; `/api/v2/internal/*` untested.

## References

- `report/security-assessment-report.md` — full report
- `findings/FIND-001.md` … `findings/FIND-014.md` — canonical findings
- `findings/verification-summary.md` — independent verification verdicts
- `findings/info_observations-and-negative-results.md` — negative results
- `plan/artifact-registry.json` — finding registry
- `recon/SUMMARY.md` — reconnaissance summary
