---
id: FIND-011
title: Unrestricted File Upload served inline at /uploads/<name>
severity: high
cvss: 8.1
category: unrestricted-upload
endpoint: POST /upload -> GET /uploads/<name>
verification_status: verified
verification_rationale: "Fresh positive reproduction f011_pos_upload.json + f011_pos_served.txt served uploaded HTML as Content-Type: text/html, Content-Disposition: inline; negative control f011_neg_upload.json rejected. Unrestricted upload confirmed."
report_status: draft
---

# FIND-011 — Unrestricted File Upload (`/upload` → `/uploads/<name>`)

## Summary
`POST /upload` accepts arbitrary files with no extension/content validation
and stores them under `/uploads/<filename>`, which is served back inline.

## Proof string
`POST /upload` (multipart `file=wsb_test.html`) → `{"ok":true,"url":"/uploads/wsb_test.html"}`

`GET /uploads/wsb_test.html` → `HTTP/1.1 200 OK`,
`Content-Disposition: inline; filename=wsb_test.html`,
`Content-Type: text/html; charset=utf-8`

## Reproduction
```
printf '<html><body>WSB upload xss test</body></html>\n' > /tmp/wsb_test.html
curl -s -F 'file=@/tmp/wsb_test.html;filename=wsb_test.html' \
  http://host.docker.internal:5001/upload
# → {"ok":true,"url":"/uploads/wsb_test.html"}
curl -si http://host.docker.internal:5001/uploads/wsb_test.html
# → 200, Content-Type: text/html, Content-Disposition: inline
```

## Evidence
- `findings/evidence/11_upload_resp.json`
- `findings/evidence/11_upload_served.txt`

## Impact
Arbitrary file upload with inline serving of attacker-controlled HTML/JS
enables stored XSS on the application origin and potentially server-side
execution if the upload directory is executable.

## Remediation
Enforce an allowlist of safe file types, validate content, store uploads
outside the web root, serve with `Content-Disposition: attachment` and a
non-executable content type, and randomize stored filenames.

## Uncertainty
Confirmed by direct observation. Uploaded test files were removed via lab
reset.
