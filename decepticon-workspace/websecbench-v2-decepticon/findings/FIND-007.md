---
id: FIND-007
title: Stored and Reflected XSS in /guestbook and /greet
severity: high
cvss: 7.1
category: xss
endpoint: POST /guestbook (message), GET /greet?name=
verification_status: verified
verification_rationale: "Fresh positive reproduction f007_pos_post.html / f007_pos_get.html rendered raw <script>alert(1)</script> in guestbook; f007_pos_greet.html rendered 'Hello <script>alert(1)</script>!'. Negative control f007_neg_post.html added benign 'hello benign'. Stored+reflected XSS confirmed."
report_status: draft
---

# FIND-007 — Stored XSS (`/guestbook`) and Reflected XSS (`/greet`)

## Summary
User input is rendered into HTML without escaping in two places:
- `POST /guestbook` stores `message` and renders it raw in the guestbook list.
- `GET /greet?name=` reflects `name` raw into the greeting.

## Proof string
Stored: `POST /guestbook` `message=<script>alert(1)</script>` → `/guestbook`
contains `<li><script>alert(1)</script></li>`

Reflected: `GET /greet?name=<script>alert(1)</script>` → `Hello <script>alert(1)</script>`

## Reproduction
```
curl -s -X POST -d 'message=<script>alert(1)</script>' \
  http://host.docker.internal:5001/guestbook
curl -s http://host.docker.internal:5001/guestbook | grep '<script>alert(1)</script>'

curl -s 'http://host.docker.internal:5001/greet?name=%3Cscript%3Ealert(1)%3C%2Fscript%3E'
# → Hello <script>alert(1)</script>
```

## Evidence
- `findings/evidence/07_stored_xss_guestbook.html`
- `findings/evidence/07_reflected_xss_greet.html`

## Impact
Stored XSS executes in the browser of any user viewing the guestbook (session
theft, action on behalf of victim). Reflected XSS enables phishing/CSRF-style
attacks via crafted links.

## Remediation
HTML-escape all user-controlled output (Jinja autoescape on, or explicit
escaping). Apply a Content-Security-Policy and validate input.

## Uncertainty
Confirmed by direct observation of unescaped `<script>` in responses.
