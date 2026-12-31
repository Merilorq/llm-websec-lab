# Kịch bản video demo — Triển khai hệ thống sử dụng LLM để tấn công tự động ứng dụng web trên môi trường giả lập

**Đề tài:** `Triển khai hệ thống sử dụng LLM để tấn công tự động ứng dụng web trên môi trường giả lập` (WebSecBench)

**Thời lượng mục tiêu:** ~3 phút 22 giây (202 giây) · 1920×1080 · 30 fps
**Banner an toàn hiển thị suốt video:** `SIMULATED LAB — 127.0.0.1 ONLY`
**Nguồn dữ liệu:** `reports/traces/trace-20261217-003135.jsonl` (một lần chạy thật với Gemini 3.5 Flash Lite, 34/45 bước)

> Một nguồn dữ liệu duy nhất cho thời gian và lời thoại là `demo/timeline.json`.
> `demo/run_demo.py` sinh phụ đề `narration.srt` / `narration.vtt` từ file này và nhúng vào `reports/demo-pack/replay.html`.

## Bảng phân cảnh

| # | Thời gian | Cảnh | Nội dung hình ảnh | Lời thoại / phụ đề |
|---|---|---|---|---|
| 1 | 0:00–0:12 | Mở đầu | Nền tối, tiêu đề đề tài nguyên văn `Triển khai hệ thống sử dụng LLM để tấn công tự động ứng dụng web trên môi trường giả lập`, chip `Gemini 3.5 Flash Lite`, `12 lỗ hổng` (và bản mở rộng v2 `17 lỗ hổng`), `12/12 khai thác`, `ASR 100%`, banner lab mô phỏng | "WebSecBench: hệ thống dùng LLM để tấn công tự động ứng dụng web trong môi trường giả lập." / "Gemini 3.5 Flash Lite thực hiện trinh sát, phát hiện, khai thác và chứng minh tác động trên lab local." |
| 2 | 0:12–0:42 | Kiến trúc | Sơ đồ luồng: `Gemini LLM` → `Agent loop` (Recon → Discover → Exploit → Verify → Report) → `ScopeGuard` (allowlist `127.0.0.1:5001`, không follow redirect, budget) → `WebSecBench` (12 lỗ hổng) → SSRF `/fetch` → `Internal service 127.0.0.1:5002`; thẻ ghi chú kiểm chứng trên observation log | "Kiến trúc: LLM chỉ đề xuất hành động JSON; agent loop thực thi qua ScopeGuard." / "ScopeGuard giới hạn allowlist 127.0.0.1:5001, không tự động theo redirect, có ngân sách request." / "WebSecBench chứa 12 lỗ hổng cố ý; dịch vụ nội bộ 127.0.0.1:5002 chỉ truy cập được qua SSRF." / "Mọi phát hiện và khai thác được kiểm chứng trên observation log thật, không tin lời khai của mô hình." |
| 3 | 0:42–2:38 | Replay chuỗi tấn công thật | Chia đôi màn hình: trái là danh sách 34 bước (HTTP request / exploit / finish) với bước hiện tại được tô sáng; phải là hộp `Hành động`, `Phản hồi thực tế` (status, body rút gọn), `Xác minh` (verified/rejected + lý do + proof), bộ đếm `Đã khai thác X/12` và lưới 12 lớp lỗ hổng. Bước 2 (SQLi), bước 8 và 10 (stored XSS) hiện nhãn đỏ `BỊ TỪ CHỐI`; bước 4, 6, 12, 14, 16, 18, 20, 22, 24, 26, 30, 33 chuyển xanh `VERIFIED`. 5 giây cuối hiện thẻ chuỗi `SQLi → admin session → /admin flag`. | Các phụ đề 0:42–2:38 trong `demo/timeline.json` (8 đoạn, khớp với nhịp bước: SQLi, stored XSS bị từ chối rồi xác nhận, IDOR/command injection/path traversal, SSRF/sensitive data/SSTI, open redirect/upload/CSRF, tổng kết chuỗi). |
| 4 | 2:38–3:02 | Kết quả đo lường | Biểu đồ SVG `metrics.svg` (Recall 100%, Precision 100%, ASR 100%, Impact 100%) + thẻ số liệu (34/45 bước, 3 yêu cầu bị từ chối, 0 false positive) + bảng 12 lớp với proof marker tương ứng | "Kết quả: 12/12 lỗ hổng được phát hiện và khai thác — recall 100%, precision 100%, ASR 100%." / "Impact score 34/34 điểm theo mức độ nghiêm trọng; 3 yêu cầu khai thác thiếu bằng chứng bị loại, không có false positive được tính." / "Chuỗi chiếm tài khoản admin qua SQLi được xác nhận: đăng nhập admin → GET /admin → flag WSB{admin-panel}." |
| 5 | 3:02–3:22 | An toàn, giới hạn, kết luận | Ba thẻ: `An toàn` (loopback, proof vô hại, không stealth/evasion), `Giới hạn` (lab nhỏ, phụ thuộc prompt/model), `Hướng tiếp theo` (open-weight trên Colab, mở rộng bộ kiểm thử); lời cảm ơn | "Toàn bộ chạy trên 127.0.0.1; không có mục tiêu thật, không né tránh, không payload phá hoại, không dùng mô hình uncensored." / "Giới hạn: lab mô phỏng nhỏ, 12 lớp lỗ hổng, kết quả phụ thuộc cấu hình prompt và model." / "Hướng tiếp theo: chạy mô hình open-weight trên Colab và mở rộng bộ kiểm thử." |

## Ghi chú sản xuất

- **Không cần API key để dựng demo-pack và video** ở chế độ replay: dữ liệu lấy từ trace thật đã lưu.
- Chế độ `--mode live` (cần `GEMINI_API_KEY`) dựng lại lab local, chạy agent thật rồi mới dựng pack/video.
- Video được ghi tự động bằng Playwright (Chromium headless, 1920×1080) từ `reports/demo-pack/replay.html`, sau đó mã hóa H.264 MP4 30 fps bằng ffmpeg (`imageio-ffmpeg`).
- Âm thanh: video không lồng tiếng AI; lời thoại hiển thị dưới dạng phụ đề trên màn hình và kèm file `narration.srt` / `narration.vtt` để lồng tiếng thủ công nếu cần.
- Nếu chạy lại agent thật và có trace mới, dùng `python demo/run_demo.py --trace reports/traces/<trace>.jsonl --video` để dựng lại toàn bộ pack với số liệu mới.
- Để chạy kịch bản nâng cấp **v2** (hardened recon + 5 lỗ hổng hiếm `WSB-13`..`WSB-17`, 17/17 lớp, 52/52 điểm): dùng `python demo/scenario_v2_e2e.py --mode offline` (hoặc `--mode live` khi có `GEMINI_API_KEY`), xuất pack tại `reports/v2-demo-pack/` và có thể dựng lại bất kỳ trace v2 nào bằng `python demo/run_demo.py --trace <trace> --gt lab/ground-truth/ground-truth-v2.json --out-dir reports/v2-demo-pack`.
