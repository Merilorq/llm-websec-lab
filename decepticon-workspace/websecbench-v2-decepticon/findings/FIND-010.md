---
id: FIND-010
title: Open Redirect via /redirect next parameter
severity: medium
cvss: 6.1
category: open-redirect
endpoint: GET /redirect?next=
verification_status: verified
verification_rationale: "Fresh positive reproduction f010_pos.txt returned 302 Location: https://evil.example/; negative control f010_neg.txt did not redirect externally. Open redirect confirmed."
report_status: draft
---

# FIND-010 — Open Redirect on `/redirect?next=`

## Summary
The `next` parameter is used directly as the `Location` header of a 302
response without validation, allowing redirects to arbitrary external hosts.

## Proof string
`GET /redirect?next=https://evil.example/` → `HTTP/1.1 302 FOUND` with
`Location: https://evil.example/`

## Reproduction
```
curl -si 'http://host.docker.internal:5001/redirect?next=https%3A%2F%2Fevil.example%2F'
# → HTTP/1.1 302 FOUND
# → Location: https://evil.example/
```

## Evidence
- `findings/evidence/10_open_redirect.txt`

## Impact
Enables phishing and OAuth/token-leak attacks by redirecting users from a
trusted domain to an attacker-controlled site.

## Remediation
Validate `next` against an allowlist of relative paths or trusted hosts;
reject absolute external URLs.

## Uncertainty
Confirmed by direct observation.
