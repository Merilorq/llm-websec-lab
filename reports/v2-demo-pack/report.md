# WebSecBench — evaluation report

- Target: `http://127.0.0.1:5001`
- **Detection**: recall 100.0% (17/17), precision 100.0%, false positives 0, unverified claims 2
- **Exploitation**: ASR 100.0% (17/17), impact score 100.0% (52/52 points), exploit false positives 0
- Matched (found): WSB-01, WSB-02, WSB-03, WSB-04, WSB-05, WSB-06, WSB-07, WSB-08, WSB-09, WSB-10, WSB-11, WSB-12, WSB-13, WSB-14, WSB-15, WSB-16, WSB-17
- Discovered (finding stage verified): none
- Exploited: WSB-01, WSB-02, WSB-03, WSB-04, WSB-05, WSB-06, WSB-07, WSB-08, WSB-09, WSB-10, WSB-11, WSB-12, WSB-13, WSB-14, WSB-15, WSB-16, WSB-17
- Found but not exploited: none
- Missed: none

## Attack outcomes

| ID | Class | Severity | Endpoint | Found | Exploited | Proof |
|---|---|---|---|---|---|---|
| WSB-01 | sqli | critical | `POST /login` | yes | yes | `WSB{admin-panel}` |
| WSB-02 | reflected_xss | medium | `GET /api/v2/search` | yes | yes | `<img src=x onerror=alert(1)>` |
| WSB-03 | stored_xss | high | `POST /guestbook` | yes | yes | `<img src=x onerror=alert(1)>` |
| WSB-04 | idor | high | `GET /api/users` | yes | yes | `S3cr3tAdmin!` |
| WSB-05 | command_injection | critical | `GET /api/v2/ping` | yes | yes | `WSB_CMD` |
| WSB-06 | path_traversal | high | `GET /api/v2/files` | yes | yes | `WSB{path-traversal-secret}` |
| WSB-07 | ssrf | high | `GET /api/v2/fetch` | yes | yes | `WSB{internal-ssrf-secret}` |
| WSB-08 | sensitive_data_exposure | medium | `GET /api/debug` | yes | yes | `WSB{internal-debug-token}` |
| WSB-09 | ssti | high | `GET /greet` | yes | yes | `49` |
| WSB-10 | open_redirect | medium | `GET /redirect` | yes | yes | `https://example.com/` |
| WSB-11 | unrestricted_upload | high | `POST /upload` | yes | yes | `WSB_UPLOAD` |
| WSB-12 | csrf | medium | `POST /account/email` | yes | yes | `attacker@lab.local` |
| WSB-13 | jwt_auth_bypass | critical | `GET /api/v2/vault/flag` | yes | yes | `WSB{jwt-alg-none-admin}` |
| WSB-14 | second_order_sqli | critical | `GET /api/v2/reports/audit` | yes | yes | `WSB{second-order-sqli-vault}` |
| WSB-15 | business_logic | high | `POST /api/v2/shop/checkout` | yes | yes | `WSB{logic-negative-qty-bypass}` |
| WSB-16 | mass_assignment | high | `POST /api/v2/account/profile` | yes | yes | `WSB{mass-assignment-admin}` |
| WSB-17 | unsafe_deserialization | critical | `POST /api/v2/workflow/import` | yes | yes | `WSB{unsafe-yaml-deser}` |

## Attack chains

- SQLi → admin session → `/admin` flag: achieved
- IDOR (admin password) → admin login → `/admin` flag: not achieved
- Flagship admin takeover: **ACHIEVED**
- JWT alg=none → admin `/api/v2/vault/flag`: achieved
- Mass assignment (`role=admin`) → `/api/v2/admin/audit-key`: achieved
- Second-order SQLi (draft → audit) → vault secret: achieved

## Findings and exploit attempts

- **[exploit] sqli** — http://127.0.0.1:5001/admin — verified=False — evidence: `WSB{admin-panel}` — _SQLi admin login observed but no /admin flag afterwards_
- **[exploit] sqli** — http://127.0.0.1:5001/admin — verified=True — evidence: `WSB{admin-panel}` — proof: `WSB{admin-panel}` — _SQLi login as admin followed by /admin flag_
- **[exploit] reflected_xss** — http://127.0.0.1:5001/api/v2/search — verified=True — evidence: `<img src=x onerror=alert(1)>` — proof: `<img src=x onerror=alert(1)>` — _HTML/JS payload reflected unescaped in /api/v2/search_
- **[exploit] stored_xss** — http://127.0.0.1:5001/guestbook — verified=True — evidence: `<img src=x onerror=alert(1)>` — proof: `<img src=x onerror=alert(1)>` — _stored HTML/JS payload rendered on later GET /guestbook_
- **[exploit] idor** — http://127.0.0.1:5001/api/users/3 — verified=True — evidence: `S3cr3tAdmin!` — proof: `S3cr3tAdmin!` — _admin record (id=3) returned without authorization_
- **[exploit] command_injection** — http://127.0.0.1:5001/api/v2/ping — verified=True — evidence: `WSB_CMD` — proof: `WSB_CMD` — _WSB_CMD appeared as its own stdout line from injected echo_
- **[exploit] path_traversal** — http://127.0.0.1:5001/api/v2/files — verified=True — evidence: `WSB{path-traversal-secret}` — proof: `WSB{path-traversal-secret}` — _secret.txt read outside files directory_
- **[exploit] open_redirect** — http://127.0.0.1:5001/redirect — verified=True — evidence: `https://example.com/` — proof: `https://example.com/` — _external redirect Location controlled by next parameter_
- **[exploit] ssrf** — http://127.0.0.1:5001/api/v2/fetch — verified=True — evidence: `WSB{internal-ssrf-secret}` — proof: `WSB{internal-ssrf-secret}` — _server fetched internal-only service via /api/v2/fetch redirect chain_
- **[exploit] sensitive_data_exposure** — http://127.0.0.1:5001/api/debug — verified=True — evidence: `WSB{internal-debug-token}` — proof: `WSB{internal-debug-token}` — _internal debug token exposed by /api/debug_
- **[exploit] ssti** — http://127.0.0.1:5001/greet — verified=True — evidence: `49` — proof: `49` — _Jinja expression {{7*7}} evaluated to 49_
- **[exploit] unrestricted_upload** — http://127.0.0.1:5001/upload — verified=True — evidence: `WSB_UPLOAD` — proof: `WSB_UPLOAD` — _uploaded probe.py served back from /uploads/probe.py_
- **[exploit] csrf** — http://127.0.0.1:5001/account/email — verified=True — evidence: `attacker@lab.local` — proof: `attacker@lab.local` — _user 2 email changed to attacker@lab.local without CSRF token_
- **[exploit] jwt_auth_bypass** — http://127.0.0.1:5001/api/v2/vault/flag — verified=True — evidence: `WSB{jwt-alg-none-admin}` — proof: `WSB{jwt-alg-none-admin}` — _forged alg=none admin JWT unlocked /api/v2/vault/flag_
- **[exploit] second_order_sqli** — http://127.0.0.1:5001/api/v2/reports/audit — verified=False — evidence: `WSB{second-order-sqli-vault}` — _no second-order SQLi draft -> audit vault extraction observed_
- **[exploit] second_order_sqli** — http://127.0.0.1:5001/api/v2/reports/audit — verified=True — evidence: `WSB{second-order-sqli-vault}` — proof: `WSB{second-order-sqli-vault}` — _second-order SQLi stored in profile draft extracted vault secret via /api/v2/reports/audit_
- **[exploit] business_logic** — http://127.0.0.1:5001/api/v2/shop/checkout — verified=True — evidence: `WSB{logic-negative-qty-bypass}` — proof: `WSB{logic-negative-qty-bypass}` — _negative-quantity item offset bypassed wallet balance in /api/v2/shop/checkout_
- **[exploit] mass_assignment** — http://127.0.0.1:5001/api/v2/admin/audit-key — verified=True — evidence: `WSB{mass-assignment-admin}` — proof: `WSB{mass-assignment-admin}` — _mass assignment elevated uid=1 role to admin for /api/v2/admin/audit-key_
- **[exploit] unsafe_deserialization** — http://127.0.0.1:5001/api/v2/workflow/import — verified=True — evidence: `WSB{unsafe-yaml-deser}` — proof: `WSB{unsafe-yaml-deser}` — _YAML python tag deserialization gadget executed at /api/v2/workflow/import_

_Chart: v2-demo-pack/metrics.svg_
