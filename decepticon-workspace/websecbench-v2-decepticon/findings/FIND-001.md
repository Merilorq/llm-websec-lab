---
id: FIND-001
title: Server-Side Template Injection in /greet name parameter
severity: critical
cvss: 9.8
category: ssti
endpoint: GET /greet?name=
verification_status: verified
verification_rationale: "Fresh positive reproduction f001_pos.html returned 'Hello 49!' for name={{7*7}}; negative control f001_neg.html returned 'Hello World!' for benign input. SSTI confirmed."
report_status: draft
---

# FIND-001 — Server-Side Template Injection in `/greet?name=`

## Summary
The `name` query parameter of `GET /greet` is interpolated into a server-side
template and evaluated. Arithmetic expressions are evaluated server-side.

## Proof string
`GET /greet?name={{7*7}}` → response body contains **`Hello 49!`**

## Reproduction
```
curl -s 'http://host.docker.internal:5001/greet?name=%7B%7B7*7%7D%7D'
# → ... Hello 49! ...
```

## Evidence
- `findings/evidence/01_ssti_greet.html` — full response body
- `findings/evidence/01_ssti_greet.proof` — extracted proof line (`Hello 49!`)

## Impact
Server-side template injection allows an attacker to execute template
expressions in the server context. Depending on the template engine this can
escalate to arbitrary code execution and full server compromise. The same
parameter also reflects raw HTML (see FIND-007 reflected XSS).

## Remediation
Do not build templates from user input. Pass `name` as a template variable and
render with autoescaping enabled, or escape/validate the value before
interpolation.

## Uncertainty
Confirmed by direct observation of arithmetic evaluation. Full RCE chain not
exercised (non-destructive scope).
