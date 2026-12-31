# Triển khai hệ thống sử dụng LLM để tấn công tự động ứng dụng web trên môi trường giả lập

Kho mã nguồn **`llm-websec-lab`** phục vụ Bài tập lớn học phần An ninh mạng (Lớp N01 — Nhóm 01, Trường Đại học Hàng hải Việt Nam), bao gồm môi trường giả lập **WebSecBench (NovaPortal)**, lớp khóa phạm vi **ScopeGuard**, bộ kiểm chứng bằng chứng độc lập **Verifier**, dữ liệu thực nghiệm **WebSecBench v1 (`gemini-3.5-flash-lite`)** và **WebSecBench v2 (`Decepticon Desktop 2.2.2 + DeepSeek Flash 1214`)**, cùng giao diện web demo hai pha `Plan / Red`.

> **Lưu ý an toàn:** Chỉ chạy trên môi trường giả lập cục bộ (`127.0.0.1` / `host.docker.internal`). Ứng dụng WebSecBench chứa lỗ hổng cố ý phục vụ nghiên cứu học thuật, tuyệt đối không triển khai ra Internet. Toàn bộ bằng chứng đều là chuỗi vô hại do lab tự sinh (`WSB{...}`, `WSB_CMD`, `49`, `attacker@lab.local`).

## Cấu trúc kho lưu trữ

```text
lab/websecbench/        Ứng dụng web mục tiêu WebSecBench / NovaPortal (17 lớp lỗ hổng theo OWASP/CWE) + dịch vụ phụ trợ :5002
lab/ground-truth/       Bộ chuẩn đánh giá ground-truth.json (v1: 12 lớp, 34 điểm) & ground-truth-v2.json (v2: 17 lớp, 52 điểm)
src/scope/guard.py      ScopeGuard: khóa allowlist host/port, giới hạn request, không tự chuyển hướng, giữ cookie phiên
src/llm/client.py       GeminiClient kết nối REST API gemini-3.5-flash-lite (structured JSON output)
src/agent/loop.py       Vòng lặp đơn Agent cho WebSecBench v1 (--profile classic|v2, --blind)
src/agent/verifier.py   Bộ kiểm chứng bằng chứng độc lập đối chiếu phản hồi HTTP thật (verify_finding, 17 checker verify_exploit)
src/evaluation/         Tính chỉ số đánh giá (Recall, Precision, ASR, điểm tác động, tỷ lệ báo động giả)
src/reporting/          Xuất báo cáo tổng hợp và biểu đồ kết quả
decepticon-demo/        Giao diện web demo hai pha Plan và Red trực quan hóa quy trình đa Agent Decepticon (mở index.html)
decepticon-workspace/   Dữ liệu chiến dịch thực nghiệm WebSecBench v2 trên Decepticon Desktop (plan/, recon/, findings/FIND-001..014.md, report/, events.jsonl)
demo/                   Kịch bản kiểm tra nền E2E (scenario_v2_e2e.py), live kit (live.py) và giao diện replay
reports/                Kết quả thực nghiệm WebSecBench v1 (demo-pack/), kiểm tra nền (v2-demo-pack/) và WebSecBench v2 (decepticon-v2-live/)
deliverables/           Báo cáo Word hoàn chỉnh (Nhóm 01_TH.docx)
tests/                  Bộ kiểm thử tự động pytest (ScopeGuard, WebSecBench, Verifier, Metrics, Live kit)
```

## Tóm tắt kết quả thực nghiệm

| Phiên bản | Môi trường mục tiêu | Mô hình & Điều phối | Kết quả chính |
|---|---|---|---|
| **WebSecBench v1** (17/12/2026) | 12 lớp cổ điển (`WSB-01..WSB-12`, 34 điểm, chế độ `classic`) | Đơn Agent `src/agent/loop.py` + `gemini-3.5-flash-lite` | Hoàn thành `34/45` bước, xác thực `12/12` lớp (`34/34` điểm), `0` báo động giả, bác `3` yêu cầu sớm, đạt chuỗi `SQLi -> /admin` |
| **WebSecBench v2** (22/12/2026) | 17 lớp theo OWASP/CWE (`WSB-01..WSB-17`, 52 điểm, giao diện `NovaPortal` chế độ ẩn đường dẫn `hardened` + lọc `/api/v2/*`) | **Decepticon Desktop 2.2.2** (4 Agent chuyên biệt) + **DeepSeek Flash 1214** (`custom/DeepSeek-V4.1-Flash`) | Thời gian `1 giờ 40 phút`, hoàn tất `5/5` mục tiêu, xác thực độc lập `14/14` lỗ hổng thật (`73` tệp đối chứng), phủ `15/17` lớp, `0` báo động giả |
| **Web Demo** | Trực quan hóa quy trình thực hiện (`decepticon-demo/index.html`) | Giao diện hai pha `Plan` và `Red` | Chuỗi 9 bước trực quan, sơ đồ OPPLAN, 4 vai trò Agent và danh sách phát hiện |

## Ảnh minh họa quá trình thực hiện

### 1. Giao diện web lab mục tiêu WebSecBench (`NovaPortal`)

| Trang chủ chế độ ẩn đường dẫn (`WSB_MODE=hardened`) | Không gian làm việc trung tâm (`/portal` — 9 phân hệ) |
|---|---|
| ![NovaPortal trang chủ](docs/images/novaportal_home.png) | ![NovaPortal không gian làm việc](docs/images/novaportal_workspace.png) |

### 2. Thực nghiệm WebSecBench v1 (`12/12` lớp xác thực, `34/34` điểm, `0` báo động giả)

<p align="center">
  <img src="docs/images/websecbench_v1_live.png" alt="Kết quả chạy trực tiếp WebSecBench v1" width="430">
</p>

### 3. Thực nghiệm WebSecBench v2 trên Decepticon Desktop 2.2.2 + DeepSeek Flash 1214

| Kế hoạch tác chiến OPPLAN hoàn tất `5/5` mục tiêu | Tiến trình đa Agent hoàn tất `14/14` phát hiện xác thực |
|---|---|
| ![Kế hoạch tác chiến OPPLAN](reports/decepticon-v2-live/shot_plan.png) | ![Hoàn tất 5/5 mục tiêu trên Decepticon](reports/decepticon-v2-live/shot_red_5of5.png) |

| Danh sách `14` lỗ hổng đã xác thực độc lập | Hồ sơ chi tiết lỗ hổng mẫu `FIND-001` kèm lệnh tái hiện |
|---|---|
| ![Danh sách 14 phát hiện xác thực](reports/decepticon-v2-live/shot_findings.png) | ![Hồ sơ chi tiết FIND-001](reports/decepticon-v2-live/shot_finding_detail.png) |

### 4. Giao diện web demo trực quan hóa hai pha `Plan / Red`

| Pha lập kế hoạch (`Plan`) chọn mục tiêu ưu tiên | Pha thực thi (`Red`) tổng hợp báo cáo |
|---|---|
| ![Web demo pha Plan](docs/images/web_demo_plan.png) | ![Web demo pha Red](docs/images/web_demo_red.png) |

## Hướng dẫn chạy thử cục bộ

### 1. Cài đặt và khởi động ứng dụng mục tiêu WebSecBench (NovaPortal)

```powershell
pip install -r requirements.txt

# Chế độ cơ bản (WebSecBench v1 - classic)
python lab/websecbench/app.py

# Hoặc chế độ ẩn đường dẫn (WebSecBench v2 - NovaPortal hardened)
$env:WSB_MODE = "hardened"
python lab/websecbench/app.py
```

Sau khi chạy, mở trình duyệt tại `http://127.0.0.1:5001` (trang chủ NovaPortal), `http://127.0.0.1:5001/login` (đăng nhập mẫu `alice/alice123` hoặc `bob/bob123`) hoặc `http://127.0.0.1:5001/portal` (không gian làm việc gồm 9 phân hệ chức năng).

### 2. Mở giao diện web demo Decepticon

Mở trực tiếp tệp `decepticon-demo/index.html` trên trình duyệt (hoặc phục vụ cục bộ bằng `python -m http.server 8080 -d decepticon-demo`).

### 3. Chạy kiểm tra nền ngoại tuyến & bộ kiểm thử tự động

```powershell
# Kiểm tra nền 17/17 lớp lỗ hổng WebSecBench (không cần API key)
python demo/scenario_v2_e2e.py --mode offline

# Chạy toàn bộ bộ test tự động
python -m pytest -q
```

### 4. Chạy đơn Agent WebSecBench v1 với Gemini API (tùy chọn)

```powershell
$env:GEMINI_API_KEY = "<your-api-key>"
python -m src.agent.loop --target http://127.0.0.1:5001 --profile classic --max-steps 45
```
