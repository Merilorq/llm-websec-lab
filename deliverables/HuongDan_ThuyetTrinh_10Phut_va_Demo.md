# Triển khai hệ thống sử dụng LLM để tấn công tự động ứng dụng web trên môi trường giả lập

## Hướng dẫn Thuyết trình 10 Phút & Demo Sản phẩm (WebSecBench v2)

> **Mục tiêu cốt lõi:** Giúp **mọi người nghe** (kể cả người không học chuyên ngành An ninh mạng) hiểu ngay đề tài làm gì, vì sao an toàn tuyệt đối trên `127.0.0.1`, vì sao tin được kết quả (`0` báo nhầm), và tận mắt thấy hệ thống **WebSecBench v2** (`17/17` lỗ hổng · `52/52` điểm) chạy trực tiếp — **trọn vẹn đúng 10 phút**.

---

## 1. Phân bổ thời gian chuẩn 10 phút (2 phương án linh hoạt)

### Phương án A — Chiếu Video giọng AI (`<= 5 phút`) + Demo trực tiếp (*Khuyên dùng*)
| Mốc thời gian | Thời lượng | Nội dung thực hiện | Tài nguyên sử dụng |
|---|---|---|---|
| `0:00 – 0:25` | 25 giây | Chào hỏi, đọc nguyên văn tên đề tài & giới thiệu ẩn dụ *"Ngôi nhà mô hình 17 ổ khóa"* | Slide 1 (`deliverables/WebSecBench_BaoCao_ThuyetTrinh.pptx`) |
| `0:25 – 4:15` | ~3 phút 45 giây | Chiếu **Video thuyết trình giọng AI** (so sánh máy quét cũ vs LLM, ScopeGuard + Verifier, đánh giá v1, nâng cấp v2 `WSB-13..17`, kết quả `17/17`) | `deliverables/WebSecBench_Video_ThuyetTrinh_AI.mp4` |
| `4:15 – 9:15` | 5 phút | **Demo sản phẩm WebSecBench v2 trực tiếp** (3 màn trình diễn mượt trên `127.0.0.1`) | PowerShell + Trình duyệt (`reports/v2-demo-pack/replay.html`) |
| `9:15 – 10:00` | 45 giây | Chốt 3 thông điệp cốt lõi & Hỏi đáp (Q&A) | Slide 10 (`deliverables/WebSecBench_BaoCao_ThuyetTrinh.pptx`) |

### Phương án B — Tự thuyết trình 10 Slide PPTX + Demo trực tiếp
| Mốc thời gian | Slide | Trọng tâm lời nói dễ hiểu |
|---|---|---|
| `0:00 – 0:30` | Slide 01 | Tên đề tài nguyên văn + Câu chuyện ngôi nhà 17 ổ khóa (`17/17`, `52/52đ`, `78/78 test`) |
| `0:30 – 1:00` | Slide 02 | Vì sao cần LLM Agent thay vì máy quét cũ gõ cửa máy móc |
| `1:00 – 1:35` | Slide 03 | Kiến trúc 4 vai trò khép kín trên `127.0.0.1` (`Agent`, `ScopeGuard`, `Verifier`, `WebSecBench v2`) |
| `1:35 – 2:10` | Slide 04 | Đánh giá bản gốc v1 (`12/12` lớp, `34đ`): điểm mạnh & 4 hạn chế khiến đề bài v1 quá dễ |
| `2:10 – 2:45` | Slide 05 | Nâng cấp v2: Giấu đường dẫn sau `/robots.txt`, `/portal`, `portal.js` & dựng 4 màng lọc `/api/v2/*` |
| `2:45 – 3:25` | Slide 06 | Giải thích bằng ngôn ngữ đời thường 5 lỗ hổng hiếm `WSB-13..17` (JWT `alg=none`, SQLi 2 nhịp, giỏ hàng âm, tự nâng quyền, YAML an toàn) |
| `3:25 – 4:00` | Slide 07 | Kết quả thật `v2-demo-pack`: `17/17`, `52/52đ`, `0 FP`, chặn 2 báo vội, 5 chuỗi tấn công |
| `4:00 – 4:35` | Slide 08 | An toàn khóa cứng (`ScopeGuard`) & Tự suy luận 100% qua `src/agent/loop.py` |
| `4:35 – 9:30` | Slide 09 + Demo | **Demo sản phẩm trực tiếp ~5 phút** (theo Mục 2 bên dưới) |
| `9:30 – 10:00` | Slide 10 | Chốt 3 điểm cốt lõi & Mời Q&A |

---

## 2. Kịch bản Demo Sản phẩm ~5 Phút (Chạy mượt offline hoặc online)

### Chuẩn bị sẵn trước khi bắt đầu (30 giây)
Mở sẵn 2 cửa sổ trên màn hình:
1. **Trình duyệt web** mở sẵn `d:\Opencode_Project\llm-websec-lab\reports\v2-demo-pack\replay.html`
2. **PowerShell** tại thư mục `d:\Opencode_Project\llm-websec-lab`

### Màn 1 (`0:00 – 1:30`) — Chạy trọn kịch bản WebSecBench v2 & 78 bài kiểm thử
Chạy kịch bản E2E mới (tự bật server cục bộ `WSB_MODE=hardened`, gọi `POST /api/lab/reset`, chạy `src.agent.loop` ở chế độ `--blind` cho đủ 17 lỗ hổng):
```powershell
python demo/scenario_v2_e2e.py --mode offline
python -m pytest -q
```
- **Kết quả trên màn hình:**
  - `Exploited: 17/17 classes | ASR 100.0% | Impact score: 52/52 points (100.0%) | FP=0 exploit_FP=0`
  - `Rejected: 2 premature claim(s) rejected by verifier`
  - `78 passed in ~8s`
- **Lời nói gợi ý:** *"Hệ thống tự dựng ngôi nhà giả lập ở chế độ ẩn đường dẫn, chạy vòng lặp suy luận qua 53 bước, tự lách 4 bộ lọc và chứng minh đủ 17/17 lỗ hổng với 0 báo động giả."*

### Màn 2 (`1:30 – 3:30`) — Chứng minh "Hàng rào ScopeGuard" & "Giám khảo từ chối báo vội"
Khởi động nhanh live kit v2 và cố tình gửi một yêu cầu ra mạng ngoài (`//example.com/`):
```powershell
python demo/live.py down
python demo/live.py reset
python demo/live.py up --profile v2
'{"method":"GET","path":"//example.com/"}' | python demo/live.py req
```
- **Kết quả trên màn hình:** `ERROR: scope: host not allowed: 'example.com'`
- **Lời nói gợi ý:** *"Nếu có ai lo AI tự chạy ra website thật bên ngoài, đây là bằng chứng hàng rào ScopeGuard trong code chặn đứng ngay lập tức."*

Sau đó chuyển sang trình duyệt mở sẵn `reports/v2-demo-pack/replay.html` (bấm `Space` để phát / dùng phím `→` tua tới cảnh Replay):
- Chỉ cho người xem khoảnh khắc **Verifier từ chối báo công sớm (`REJECTED`)** khi AI chưa vào `/admin` hay chưa kích hoạt `/api/v2/reports/audit`, rồi mới chuyển xanh **`VERIFIED` 17/17**.

### Màn 3 (`3:30 – 5:00`) — Đối chiếu 5 lỗ hổng hiếm (`WSB-13..17`) & Dọn sạch lab
Mở nhanh `reports/v2-demo-pack/report.md` (hoặc `summary.json`) để chỉ vào bảng 17 lỗ hổng và 5 chuỗi tấn công (`jwt_admin_vault`, `mass_assignment_admin`, `second_order_sqli_vault`, `sqli_admin_takeover`, `SSRF + Open Redirect`).
- *(Tùy chọn nếu có mạng & `GEMINI_API_KEY`)*: Có thể chạy thật với Gemini qua `python demo/scenario_v2_e2e.py --mode live`, hoặc mở terminal theo dõi `python demo/live.py tail`.
- Kết thúc demo, tắt sạch lab cục bộ:
```powershell
python demo/live.py down
```

---

## 3. Lệnh tái tạo bộ tài liệu thuyết trình (khi cần cập nhật lại)

```powershell
# 1. Sinh lại 9 sơ đồ kiến trúc vector sạch (không ảnh robot AI)
python deliverables/build_assets.py

# 2. Dựng lại bộ 10 slide PowerPoint (<=10 phút, kèm speaker notes)
python deliverables/build_pptx.py

# 3. Dựng lại Video thuyết trình giọng AI (<=5 phút, kèm SRT/VTT)
python deliverables/build_video.py
```
