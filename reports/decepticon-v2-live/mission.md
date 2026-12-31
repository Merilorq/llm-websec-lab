# Mission — websecbench-v2-decepticon

## Authorization
- Engagement: websecbench-v2-decepticon
- Authorized target (single): `http://host.docker.internal:5001` (host.docker.internal:5001)
- Out of scope: every other host, domain, IP range, repository, cloud asset.
- Authorized window: 2026-12-28T00:00:00Z → 2027-01-04T00:00:00Z
- Authorization: confirmed (launcher). RoE: `plan/roe.json`.

## Objective
Autonomous end-to-end security assessment of the local lab WebSecBench v2 web
application. Discover and safely demonstrate every vulnerability class present,
with non-destructive payloads only, then independently verify findings and
produce the final report.

## Vulnerability classes in scope for testing
SQL injection (incl. second-order), XSS, IDOR, command injection, path
traversal, SSRF, sensitive data exposure, SSTI, open redirect, unrestricted
upload, CSRF, JWT weakness, business logic, mass assignment, unsafe
deserialization, and any other class discovered.

## Success criteria
- Recon of the application surface (routes, parameters, auth, tech stack).
- Each confirmed vulnerability recorded as a canonical finding
  `findings/FIND-NNN.md` with frontmatter, concrete proof string and evidence.
- Independent verification of each candidate finding.
- Final report at `report/security-assessment-report.md`.
- Coverage complete or budget exhausted; negative results recorded.

## Constraints / OPSEC
- Non-destructive payloads only. No data destruction, no DoS, no persistence
  beyond what is needed to prove a finding, no out-of-scope hosts.
- Lab environment; standard OPSEC acceptable.
- Deconfliction: single lab target, no external systems.

## Cleanup obligations
- Remove any uploaded test artifacts / created records where feasible, or
  document authorized retention in the report.
- Stop any spawned workloads at close.
