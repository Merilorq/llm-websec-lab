---
id: FIND-012
title: CSRF — state-changing endpoints accept cross-origin requests without tokens
severity: medium
cvss: 6.5
category: csrf
endpoint: POST /guestbook, POST /login, POST /account/email, POST /upload
verification_status: verified
verification_rationale: "Fresh positive reproduction f012_pos_guestbook.body / f012_pos_email_readback.json accepted cross-origin POST with no CSRF token; negative control f012_neg_guestbook.body showed no token enforcement. CSRF confirmed."
report_status: draft
---

# FIND-012 — Cross-Site Request Forgery (No CSRF Tokens)

## Summary
State-changing POST endpoints accept requests with no CSRF token and no
Origin/Referer validation. A cross-origin `Origin: http://evil.example` POST is
processed normally.

## Proof string
`POST /guestbook` with `Origin: http://evil.example` → `HTTP 200` (message
stored). `POST /login` with `Origin: http://evil.example` → `HTTP 200`.

## Reproduction
```
curl -s -o /dev/null -w '%{http_code}\n' -X POST \
  -H 'Origin: http://evil.example' -d 'message=csrf-test' \
  http://host.docker.internal:5001/guestbook
# → 200

curl -s -o /dev/null -w '%{http_code}\n' -X POST \
  -H 'Origin: http://evil.example' -d 'username=alice&password=alice123' \
  http://host.docker.internal:5001/login
# → 200
```

## Evidence
- `findings/evidence/12_csrf_guestbook.status`
- `findings/evidence/12_csrf_login.status`

## Impact
An attacker page can force a logged-in victim's browser to perform
state-changing actions (post messages, change email, upload files) without
consent.

## Remediation
Require anti-CSRF tokens on all state-changing requests, validate
Origin/Referer, and set `SameSite=Lax/Strict` on session cookies.

## Uncertainty
Confirmed by direct observation of cross-origin POST acceptance.
