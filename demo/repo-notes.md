# Đánh giá 3 repo tham khảo cho WebSecBench

Ngày khảo sát: 2026-12-17. Phạm vi: chỉ đánh giá qua README/API GitHub, **không clone, không cài, không chạy** repo ngoài vào máy lab.

## Tóm tắt nhanh

| Repo | Bản chất | Dùng được cho khóa luận? | Mức độ ưu tiên |
|---|---|---|---|
| `The-Art-of-Hacking/websploit` | Bộ lab Docker của Omar Santos (Kali/Parrot + Docker, ~8 GB RAM) gồm nhiều app cố ý có lỗ hổng + kho tài nguyên | **Có, như target mở rộng tương lai** — cần Docker/WSL2; không thay thế WebSecBench | Trung bình (sau khi có môi trường Docker) |
| `The-Art-of-Hacking/h4cker` | Kho tài liệu/tài nguyên + lab hướng dẫn (MIT), có `ai/`, `build-your-own-lab/`, `training-reference/` | **Có, làm tài liệu tham chiếu** cho phần related work/đạo đức/lab design; không phải engine | Cao (chi phí gần như 0) |
| `Z4nzu/hackingtool` | TUI 219 tool / 21 nhóm, chỉ Linux/macOS (không hỗ trợ Windows), có AI layer và `--engagement` xuất `findings.json` + báo cáo Markdown | **Không nên tích hợp làm core**; chỉ dùng làm related work / ý tưởng định dạng báo cáo; nhiều nhóm công cụ ngoài phạm vi (phishing, RAT, DDoS) | Thấp |

## 1. `https://github.com/The-Art-of-Hacking/websploit`

- **Không phải** framework `fsecurify/websploit` cũ; đây là **WebSploit Labs** của Omar Santos (GPL-3.0, nhánh `master`, Python, tạo 2019, cập nhật 2026-10-13).
- Gồm các app cố ý có lỗ hổng chạy trong Docker container trên Kali/Parrot (hoặc VM), kèm rất nhiều tài nguyên học tập.
- `additional-labs/` có các lab trùng lớp với WebSecBench: `SQLi` (`sqli-breach`), `XSS` (`phantom-script`), `Command_Injection` (`shell-inject`), `Path_Traversal` (`maze-walker`), `SSRF` (`trojan-relay`), `render-reign` (SSTI), cùng `GraphQL`, `XXE`, `token-tower` (JWT), `Prototype_Pollution`, `deserial-gate`, `Multi-Vulnerability-Gauntlet` (`hydra-nexus`).
- **Có thể tận dụng:**
  1. Làm **external target / benchmark mở rộng** trong tương lai: giữ nguyên WebSecBench làm lab chính (nhẹ, chạy local không cần Docker, có ground truth + verifier theo lớp), thêm adapter để agent loop trỏ sang một container WebSploit đã bật (ví dụ `http://127.0.0.1:<port>`), qua đó kiểm tra khả năng tổng quát hóa của LLM.
  2. Trích dẫn làm related work (các lab web cố ý có lỗ hổng phục vụ đào tạo) và tham khảo cách đặt tên/che giấu container.
- **Rào cản:** yêu cầu Docker + Kali/Parrot (README khuyến nghị VM 8 GB RAM); máy hiện tại **chưa có Docker** nên chưa thể kiểm chứng; giấy phép GPL-3.0 — nếu sao chép mã phải tuân thủ, tốt nhất **chỉ chạy như service bên ngoài**, không vendor code vào repo.
- **Kết luận:** không dùng cho bản demo live hiện tại; ghi vào hướng phát triển (mục “external target”) khi có môi trường Docker/WSL2.

## 2. `https://github.com/The-Art-of-Hacking/h4cker`

- Kho tài nguyên an ninh mạng do Omar Santos duy trì (MIT), gồm `ai/`, `cybersecurity-domains/`, `build-your-own-lab/`, `training-reference/`, `certifications/`.
- Không phải benchmark web có thể chạy bằng một lệnh, cũng không có verifier/ground truth để chấm ASR.
- **Có thể tận dụng:** trích nguồn cho chương bối cảnh/related work (AI cho security, prompt injection, safe lab), tham khảo checklist dựng lab an toàn (`build-your-own-lab/`), và tài liệu hướng dẫn sinh viên/người đánh giá tái lập WebSecBench.
- **Rào cản:** nội dung đồ sộ, nhiều link ngoài; không nên biến thành dependency runtime.
- **Kết luận:** dùng làm tài liệu tham chiếu và nguồn trích dẫn; không cần đưa code vào repo.

## 3. `https://github.com/Z4nzu/hackingtool`

- Công cụ TUI tuyển chọn ~219 tool thuộc 21 nhóm (Python 3.10+), **chỉ Linux/macOS**, không hỗ trợ Windows.
- Có lớp AI (dùng key người dùng/Ollama), chế độ `--engagement` headless xuất `findings.json` + báo cáo Markdown, catalog YAML, `src/hackingtool/skill/OPERATOR.md`.
- **Điểm giống về ý tưởng:** agent tự lập kế hoạch và ghi bằng chứng ra `findings.json` + báo cáo; có thể tham khảo cấu trúc catalog/báo cáo.
- **Lý do không tích hợp:**
  1. Không chạy trên Windows (máy lab hiện tại), phải qua WSL/VM Linux.
  2. Chứa nhiều nhóm tấn công ngoài phạm vi mô phỏng học thuật (phishing, RAT, DDoS) — trái nguyên tắc chỉ chạy trên lab loopback, payload vô hại.
  3. Không có ground truth/verifier theo lớp như WebSecBench; không chứng minh được tác động thật theo từng lớp mà chỉ chạy tool rồi tổng hợp.
  4. Nếu so sánh như baseline, nên chạy trong VM/Linux riêng, chỉ trỏ vào WebSecBench đã được cấp phép, và ghi rõ giới hạn đạo đức.
- **Kết luận:** chỉ nhắc trong related work (so sánh “tool catalog + AI planner” với “agent có ScopeGuard + verifier”); không cài, không vendor, không dùng trong demo.

## Khuyến nghị

1. **Giữ WebSecBench + agent loop + verifier hiện tại làm lõi** vì kiểm soát được scope, ground truth, bằng chứng và tái lập không cần Docker.
2. **Thêm `h4cker` vào danh mục tài liệu tham chiếu** (không cần code).
3. **Để `websploit` làm mục tiêu mở rộng phase sau** nếu có Docker/WSL2; chỉ viết adapter cấu hình target, không copy mã GPL vào repo.
4. **Không dùng `hackingtool`** ngoài việc tham khảo ý tưởng trong related work.
