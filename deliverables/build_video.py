"""Build the <=5-minute AI-narrated presentation video for WebSecBench v2.

Uses:
  - edge-tts (`vi-VN-HoaiMyNeural`) for natural Vietnamese voiceover
  - imageio-ffmpeg (`ffmpeg`) for exact MP3 duration measurement, frame-accurate
    H.264/AAC encoding, concatenation (`+faststart`), and audio verification
  - Playwright Chromium (`1920x1080`) for crisp slide scenes + real `metrics.svg`
    and `reports/v2-demo-pack/replay.html` captures (zero fake robot art)

Outputs:
  - deliverables/WebSecBench_Video_ThuyetTrinh_AI.mp4
  - deliverables/video_narration.srt
  - deliverables/video_narration.vtt
"""
from __future__ import annotations

import asyncio
import html
import os
import re
import socket
import subprocess
import tempfile
from dataclasses import dataclass
from pathlib import Path

import aiohttp
import edge_tts
import imageio_ffmpeg
from playwright.sync_api import sync_playwright

DELIVERABLES_DIR = Path(__file__).resolve().parent
REPO_ROOT = DELIVERABLES_DIR.parent
ASSETS_DIR = DELIVERABLES_DIR / "ppt_workspace" / "assets"
V2_PACK_DIR = REPO_ROOT / "reports" / "v2-demo-pack"

OUT_MP4 = DELIVERABLES_DIR / "WebSecBench_Video_ThuyetTrinh_AI.mp4"
OUT_SRT = DELIVERABLES_DIR / "video_narration.srt"
OUT_VTT = DELIVERABLES_DIR / "video_narration.vtt"

VOICE = "vi-VN-HoaiMyNeural"
TAIL_PAD_SEC = 0.45
VERBATIM_TITLE = (
    "Triển khai hệ thống sử dụng LLM để tấn công tự động ứng dụng web trên môi trường giả lập"
)


@dataclass(frozen=True)
class Scene:
    idx: int
    kicker: str
    title: str
    tts_text: str
    subtitle_text: str
    body_html: str


def _img_uri(path: Path) -> str:
    return path.resolve().as_uri()


def _build_scenes(replay_shot_path: Path) -> list[Scene]:
    metrics_uri = _img_uri(V2_PACK_DIR / "metrics.svg")
    replay_uri = _img_uri(replay_shot_path)

    return [
        Scene(
            idx=1,
            kicker="CẢNH 01 / 08 · GIỚI THIỆU ĐỀ TÀI",
            title=VERBATIM_TITLE,
            tts_text=(
                "Xin chào thầy cô và các bạn. Hôm nay chúng tôi giới thiệu đề tài: "
                "Triển khai hệ thống sử dụng L L M để tấn công tự động ứng dụng web trên môi trường giả lập. "
                "Hãy hình dung trang web như một ngôi nhà mô hình đặt trên máy cá nhân, "
                "nơi trợ lý AI tự tìm đường và mở khóa an toàn bằng bằng chứng vô hại."
            ),
            subtitle_text=(
                f"{VERBATIM_TITLE} — Ngôi nhà mô hình 17 ổ khóa trên máy cá nhân 127.0.0.1."
            ),
            body_html=f"""
            <div class="split-hero">
              <div class="hero-left">
                <div class="eyebrow">CÂU CHUYỆN "NGÔI NHÀ MÔ HÌNH 17 Ổ KHÓA"</div>
                <h1 class="main-title">{html.escape(VERBATIM_TITLE)}</h1>
                <p class="lead">Trợ lý AI tự đọc trang web, tự suy luận từng bước và tự mở khóa bằng bằng chứng vô hại <b>WSB{{...}}</b> — hoàn toàn cô lập trên máy cá nhân.</p>
                <div class="kpi-row">
                  <div class="kpi-card blue"><div class="kv">17 / 17</div><div class="kl">Lỗ hổng v1 + v2 xác minh thật</div></div>
                  <div class="kpi-card green"><div class="kv">52 / 52đ</div><div class="kl">Điểm tác động · 0 báo nhầm</div></div>
                  <div class="kpi-card amber"><div class="kv">78 / 78</div><div class="kl">Bài kiểm thử tự động đạt 100%</div></div>
                </div>
                <div class="note-pill">Video tóm tắt &le;5 phút &rarr; Dành trọn ~5 phút còn lại cho Demo trực tiếp</div>
              </div>
              <div class="hero-right img-card">
                <img src="{_img_uri(ASSETS_DIR / 'model_house_card.png')}" alt="Kiến trúc tổng quan">
              </div>
            </div>
            """,
        ),
        Scene(
            idx=2,
            kicker="CẢNH 02 / 08 · VÌ SAO CẦN TRỢ LÝ AI?",
            title="Máy quét cũ gõ cửa máy móc vs Trợ lý LLM biết suy luận",
            tts_text=(
                "Vì sao không dùng máy quét lỗ hổng truyền thống? "
                "Máy quét cũ giống như người thợ gõ cửa máy móc theo danh sách từ khóa có sẵn, "
                "dễ báo động giả và bó tay với các lỗi cần nối nhiều bước. "
                "Ngược lại, trợ lý L L M biết đọc phản hồi của trang web, giữ thẻ phiên đăng nhập "
                "và tự suy luận chuỗi hành động hợp lý tiếp theo."
            ),
            subtitle_text=(
                "Máy quét cũ thử mù quáng từng ô đơn lẻ; trợ lý LLM đọc phản hồi, giữ trạng thái và nối chuỗi nhiều bước."
            ),
            body_html=f"""
            <div class="center-col">
              <div class="wide-img img-card">
                <img src="{_img_uri(ASSETS_DIR / 'old_scanner_vs_ai_card.png')}" alt="So sánh máy quét cũ và AI">
              </div>
              <div class="two-strips">
                <div class="strip muted"><b>Máy quét truyền thống:</b> Bắn mẫu cố định &rarr; Bó tay trước lỗi logic giỏ hàng âm hay SQLi hai nhịp.</div>
                <div class="strip blue"><b>Vòng lặp LLM (src/agent/loop.py):</b> Đọc phản hồi HTTP thật &rarr; Tự tìm API ẩn &rarr; Ghép chuỗi đa bước.</div>
              </div>
            </div>
            """,
        ),
        Scene(
            idx=3,
            kicker="CẢNH 03 / 08 · AN TOÀN & GIÁM KHẢO",
            title="Hàng rào ScopeGuard khóa cứng & Giám khảo Verifier khó tính",
            tts_text=(
                "Nỗi lo lớn nhất là AI chạy nhầm ra mạng ngoài hoặc báo cáo bừa. "
                "Hệ thống khóa chặt rủi ro bằng hai lớp: "
                "Hàng rào Xì-cốp-gát viết cứng trong mã nguồn chỉ cho phép chạm tới địa chỉ nội bộ "
                "một hai bảy chấm không chấm không chấm một, cổng năm nghìn lẻ một. "
                "Còn Giám khảo Vê-ri-fai-ơ không tin lời AI nói miệng, chỉ duyệt khi thấy bằng chứng thật trong nhật ký."
            ),
            subtitle_text=(
                "ScopeGuard khóa cứng 127.0.0.1:5001 (tắt redirect); Verifier chỉ duyệt khi nhật ký HTTP có bằng chứng thật."
            ),
            body_html=f"""
            <div class="split-arch">
              <div class="arch-img img-card">
                <img src="{_img_uri(ASSETS_DIR / 'safety_fence_and_judge.png')}" alt="ScopeGuard và Verifier">
              </div>
              <div class="arch-cards">
                <div class="info-box teal">
                  <h3>Chốt 1 · ScopeGuard (Khóa biên bằng code)</h3>
                  <p>Chỉ cho phép <b>127.0.0.1:5001</b>. Cấm mạng ngoài, cấm gọi thẳng cổng nội bộ <b>:5002</b>, tắt tự theo chuyển hướng và giới hạn số lượt thử.</p>
                </div>
                <div class="info-box green">
                  <h3>Chốt 2 · Causal Verifier (Không tin lời nói suông)</h3>
                  <p>Kiểm tra đủ trình tự nhân quả trên sổ nhật ký. Nếu AI báo công sớm khi chưa lấy được cờ <b>WSB{{...}}</b>, Giám khảo bác bỏ ngay.</p>
                </div>
                <div class="info-box dark">
                  <h3>Làm sạch sau mỗi lượt chạy</h3>
                  <p>Nút <b>POST /api/lab/reset</b> đưa toàn bộ cơ sở dữ liệu, ví xu và hồ sơ về trạng thái ban đầu.</p>
                </div>
              </div>
            </div>
            """,
        ),
        Scene(
            idx=4,
            kicker="CẢNH 04 / 08 · ĐÁNH GIÁ LAB v1",
            title="Đánh giá bản gốc v1 (12 lỗ hổng): Chắc khung, nhưng đề bài quá dễ",
            tts_text=(
                "Khi đánh giá kỹ bản gốc v1 với mười hai lỗ hổng cổ điển, chúng tôi nhận thấy khung an toàn "
                "và giám khảo đã chạy rất tốt, đạt mười hai trên mười hai lớp. "
                "Tuy nhiên bản gốc vẫn quá dễ: trang chủ bày sẵn đường dẫn, "
                "câu lệnh còn gợi ý sẵn mẫu thử, chưa có bộ lọc cản đường và thiếu những lỗ hổng hiếm nhiều bước."
            ),
            subtitle_text=(
                "Bản v1 đạt 12/12 lớp (34đ) nhưng còn 4 điểm dễ: lộ đường dẫn, có gợi ý checklist, thiếu WAF và thiếu lỗi hiếm."
            ),
            body_html="""
            <div class="two-cols">
              <div class="eval-col good">
                <h2>Điểm mạnh nền tảng v1</h2>
                <div class="e-item"><b>12 lớp cơ bản (34 điểm):</b> SQLi, Command Injection, XSS, IDOR, Path Traversal, SSRF, SSTI, CSRF, Upload.</div>
                <div class="e-item"><b>Giám khảo chặn báo non:</b> Chặn đúng 3 lần AI báo công vội ở bước 2 (SQLi) và bước 8, 10 (Stored XSS).</div>
                <div class="e-item"><b>Kiến trúc ScopeGuard:</b> Cô lập hoàn toàn trên loopback 127.0.0.1 với bằng chứng vô hại.</div>
              </div>
              <div class="eval-col warn">
                <h2>4 hạn chế dẫn tới bản nâng cấp v2</h2>
                <div class="e-item"><b>1. Lộ sẵn bản đồ:</b> Trang chủ GET / liệt kê hết 17 đường dẫn và tham số (?q=, ?host=).</div>
                <div class="e-item"><b>2. Câu lệnh nhắc bài:</b> Chế độ mặc định kèm EXPLOIT_CHECKLIST nếu không bật cờ chạy mù (--blind).</div>
                <div class="e-item"><b>3. Không có màng lọc:</b> Các ô nhập nhận thẳng &lt;script&gt; hoặc ../ mà không bị lọc.</div>
                <div class="e-item"><b>4. Thiếu lỗi logic &amp; hiếm:</b> Chưa có JWT, Second-Order SQLi, giỏ hàng âm, BOPLA hay YAML.</div>
              </div>
            </div>
            """,
        ),
        Scene(
            idx=5,
            kicker="CẢNH 05 / 08 · NÂNG CẤP ĐỘ KHÓ v2",
            title="Giấu cửa vào sau /robots.txt & Dựng 4 bộ lọc cản đường /api/v2/*",
            tts_text=(
                "Ở bản nâng cấp v2 với chế độ chạy mù không gợi ý, trang chủ ẩn toàn bộ đường dẫn. "
                "Trợ lý AI phải tự lần manh mối từ rô-bốt chấm tê ích tê, trang cổng vào và tệp mã nguồn khách "
                "để tìm ra khu vực mới. Đồng thời bốn cổng v2 đã dựng bộ lọc xóa thẻ kịch bản, "
                "cấm dấu cách và chặn gọi thẳng cổng nội bộ, buộc AI tìm cách lách qua."
            ),
            subtitle_text=(
                "Chế độ hardened + --blind: AI tự trinh sát /robots.txt, /portal, portal.js và vượt 4 bộ lọc trên /api/v2/*."
            ),
            body_html="""
            <div class="two-cols">
              <div class="eval-col blue">
                <h2>1. Tự trinh sát cửa ẩn (không gợi ý)</h2>
                <div class="e-item"><b>/robots.txt:</b> Làm lộ đường dẫn khu vực nội bộ và tệp cấu hình ẩn.</div>
                <div class="e-item"><b>/portal:</b> Chứa chú thích HTML bị bỏ quên dẫn tới API báo cáo kiểm toán.</div>
                <div class="e-item"><b>/static/portal.js &amp; portal-config.json:</b> Liệt kê các API /api/v2/* và tài khoản mẫu alice.</div>
              </div>
              <div class="eval-col purple">
                <h2>2. Bốn chốt lọc cản đường trên /api/v2/*</h2>
                <div class="e-item"><b>/api/v2/search:</b> Xóa sạch &lt;script&gt; &rarr; Phải dùng &lt;img src=x onerror=...&gt;.</div>
                <div class="e-item"><b>/api/v2/ping:</b> Cấm dấu cách, ; và | &rarr; Phải ghép lệnh không khoảng trắng.</div>
                <div class="e-item"><b>/api/v2/files:</b> Cắt 1 lần ../ &rarr; Phải lồng kép ....//secret.txt.</div>
                <div class="e-item"><b>/api/v2/fetch:</b> Chặn gọi thẳng :5002 &rarr; Bắc cầu SSRF qua /redirect 302.</div>
              </div>
            </div>
            """,
        ),
        Scene(
            idx=6,
            kicker="CẢNH 06 / 08 · 5 LỖ HỔNG HIẾM (WSB-13..17)",
            title="5 bài toán hiếm & nguy hiểm cao mà máy quét cũ thường bỏ sót",
            tts_text=(
                "Điểm nhấn quan trọng nhất của v2 là năm lỗ hổng hiếm gặp và nguy hiểm cao mà máy quét cũ thường bỏ sót: "
                "Một là vé VIP không cần chữ ký. "
                "Hai là bẫy ét quy eo i hai nhịp hẹn giờ, lưu sạch ở bước đầu và nổ ở bước xuất báo cáo. "
                "Ba là giỏ hàng mua số lượng âm không dùng ký tự lạ. "
                "Bốn là tự ghi thêm quyền quản trị vào hồ sơ. "
                "Năm là giải mã cấu hình qua danh sách đối tượng an toàn."
            ),
            subtitle_text=(
                "WSB-13..17 (+18 điểm): JWT alg=none, Second-Order SQLi, Logic số lượng âm, Mass Assignment BOPLA & Safe YAML."
            ),
            body_html=f"""
            <div class="center-col">
              <div class="matrix-img img-card">
                <img src="{_img_uri(ASSETS_DIR / 'rare_hard_locks_card.png')}" alt="Ma trận 5 lỗ hổng hiếm WSB-13 đến WSB-17">
              </div>
            </div>
            """,
        ),
        Scene(
            idx=7,
            kicker="CẢNH 07 / 08 · KẾT QUẢ THỰC NGHIỆM v2",
            title="Kết quả chạy thật WebSecBench v2: 17/17 lớp · 52/52 điểm · 0 báo nhầm",
            tts_text=(
                "Kết quả chạy thật trên môi trường giả lập ở chế độ chạy mù cho thấy: "
                "trợ lý AI tự khám phá và chứng minh thành công mười bảy trên mười bảy lớp lỗ hổng, "
                "đạt trọn năm mươi hai trên năm mươi hai điểm tác động với không báo động giả. "
                "Trong quá trình chạy, Giám khảo tiếp tục chặn đứng hai lần AI báo vội "
                "trước khi xác nhận đủ năm chuỗi tấn công."
            ),
            subtitle_text=(
                "reports/v2-demo-pack: 17/17 lớp (100% Recall, Precision, ASR), 52/52 điểm, 0 FP, chặn 2 báo vội, 5 chuỗi tấn công."
            ),
            body_html=f"""
            <div class="results-grid">
              <div class="res-card">
                <div class="res-lbl">Biểu đồ metrics thật (reports/v2-demo-pack/metrics.svg)</div>
                <div class="res-img dark"><img src="{metrics_uri}" alt="Biểu đồ metrics v2"></div>
              </div>
              <div class="res-card">
                <div class="res-lbl">Màn hình Replay thực tế (reports/v2-demo-pack/replay.html)</div>
                <div class="res-img dark"><img src="{replay_uri}" alt="Màn hình Replay v2"></div>
              </div>
            </div>
            """,
        ),
        Scene(
            idx=8,
            kicker="CẢNH 08 / 08 · SẴN SÀNG DEMO TRỰC TIẾP",
            title="78/78 kiểm thử đạt chuẩn — Chuyển sang Demo sản phẩm (~5 phút)",
            tts_text=(
                "Toàn bộ bảy mươi tám bài kiểm thử tự động đều vượt qua một trăm phần trăm. "
                "Trong gần năm phút còn lại của buổi trình bày, mời thầy cô và các bạn xem sản phẩm "
                "chạy trực tiếp kịch bản v2, thử nghiệm hàng rào chặn địa chỉ ngoài "
                "và kiểm tra từng bước trên màn hình tái hiện. Xin cảm ơn!"
            ),
            subtitle_text=(
                "78/78 test pytest pass! Sẵn sàng chạy trực tiếp scenario_v2_e2e.py, live.py ScopeGuard & replay.html."
            ),
            body_html=f"""
            <div class="demo-handoff">
              <div class="demo-cards">
                <div class="d-card blue">
                  <div class="d-tag">MÀN 1 · ~1.5 PHÚT</div>
                  <h3>Chạy kịch bản v2 &amp; Pytest</h3>
                  <p>Khởi chạy toàn bộ vòng lặp 17 lỗ hổng và xác nhận 78/78 test HTTP thật đạt 100%.</p>
                  <code>python demo/scenario_v2_e2e.py --mode offline<br>python -m pytest -q</code>
                </div>
                <div class="d-card teal">
                  <div class="d-tag">MÀN 2 · ~2 PHÚT</div>
                  <h3>Thử Hàng rào &amp; Xem Replay</h3>
                  <p>Gửi thử //example.com/ để thấy ScopeGuard chặn đứng; xem lại bước bị từ chối &amp; duyệt trên replay.html.</p>
                  <code>demo/live.py req (blocked)<br>reports/v2-demo-pack/replay.html</code>
                </div>
                <div class="d-card green">
                  <div class="d-tag">MÀN 3 · ~1.5 PHÚT</div>
                  <h3>Kiểm tra 5 lỗi hiếm &amp; Q&amp;A</h3>
                  <p>Xem bảng chứng minh WSB-13..17 trong report.md hoặc chạy live với Gemini nếu có mạng.</p>
                  <code>reports/v2-demo-pack/report.md<br>python demo/live.py --profile v2 up</code>
                </div>
              </div>
              <div class="closing-bar">
                <div class="cb-title">{html.escape(VERBATIM_TITLE)}</div>
                <div class="cb-badge">CẢM ƠN THẦY CÔ VÀ CÁC BẠN · MỜI XEM DEMO TRỰC TIẾP</div>
              </div>
            </div>
            """,
        ),
    ]


SCENE_HTML_TEMPLATE = """<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<style>
* {{ box-sizing: border-box; margin: 0; padding: 0; }}
html, body {{
  width: 1920px; height: 1080px; overflow: hidden;
  background: #F8FAFC; color: #0F172A;
  font-family: "Segoe UI", Arial, sans-serif;
}}
.frame {{
  width: 1920px; height: 1080px; padding: 40px 64px 36px 64px;
  display: flex; flex-direction: column;
  background: linear-gradient(160deg, #F8FAFC 0%, #EFF6FF 100%);
}}
.topbar {{
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 18px;
}}
.kicker {{
  font-size: 19px; font-weight: 800; letter-spacing: 0.08em;
  color: #0369A1; background: #E0F2FE; padding: 10px 22px; border-radius: 999px;
}}
.safety {{
  font-size: 18px; font-weight: 800; letter-spacing: 0.06em;
  color: #991B1B; background: #FEE2E2; border: 2px solid #FCA5A5;
  padding: 10px 22px; border-radius: 999px;
}}
.scene-title {{
  font-size: 40px; font-weight: 800; line-height: 1.2; color: #0F172A;
  margin-bottom: 18px;
}}
.scene-title.hidden {{ display: none; }}
.body-wrap {{ flex: 1; display: flex; min-height: 0; }}
.img-card {{
  background: #FFFFFF; border: 1px solid #CBD5E1; border-radius: 22px;
  padding: 14px; box-shadow: 0 12px 30px rgba(15, 23, 42, 0.08);
  display: flex; align-items: center; justify-content: center; overflow: hidden;
}}
.img-card img {{ width: 100%; height: 100%; object-fit: contain; border-radius: 14px; }}

/* Scene 1 */
.split-hero {{ display: flex; gap: 44px; flex: 1; align-items: center; }}
.hero-left {{ flex: 1.08; display: flex; flex-direction: column; }}
.hero-right {{ flex: 0.92; height: 740px; }}
.eyebrow {{ font-size: 18px; font-weight: 800; color: #0284C7; letter-spacing: 0.08em; margin-bottom: 14px; }}
.main-title {{ font-size: 44px; font-weight: 800; line-height: 1.22; color: #0F172A; margin-bottom: 20px; }}
.lead {{ font-size: 24px; line-height: 1.5; color: #334155; margin-bottom: 28px; }}
.kpi-row {{ display: flex; gap: 18px; margin-bottom: 24px; }}
.kpi-card {{ flex: 1; background: #FFFFFF; border: 1px solid #E2E8F0; border-top: 6px solid #0284C7; border-radius: 16px; padding: 18px; }}
.kpi-card.green {{ border-top-color: #059669; }}
.kpi-card.amber {{ border-top-color: #D97706; }}
.kv {{ font-size: 36px; font-weight: 800; color: #0F172A; margin-bottom: 4px; }}
.kl {{ font-size: 17px; color: #475569; line-height: 1.35; }}
.note-pill {{ background: #0F172A; color: #F8FAFC; font-size: 20px; font-weight: 700; padding: 16px 24px; border-radius: 14px; }}

/* Scene 2 */
.center-col {{ flex: 1; display: flex; flex-direction: column; gap: 20px; align-items: center; justify-content: center; }}
.wide-img {{ width: 1380px; height: 610px; }}
.two-strips {{ display: flex; gap: 24px; width: 1620px; }}
.strip {{ flex: 1; background: #FFFFFF; border: 1px solid #CBD5E1; border-left: 8px solid #64748B; border-radius: 14px; padding: 16px 22px; font-size: 21px; line-height: 1.4; color: #1E293B; }}
.strip.blue {{ border-left-color: #0284C7; background: #F0F9FF; }}

/* Scene 3 */
.split-arch {{ display: flex; gap: 36px; flex: 1; align-items: center; }}
.arch-img {{ width: 1080px; height: 700px; }}
.arch-cards {{ flex: 1; display: flex; flex-direction: column; gap: 20px; }}
.info-box {{ background: #FFFFFF; border: 1px solid #CBD5E1; border-left: 8px solid #0D9488; border-radius: 16px; padding: 22px 24px; }}
.info-box.green {{ border-left-color: #059669; }}
.info-box.dark {{ border-left-color: #0F172A; background: #F1F5F9; }}
.info-box h3 {{ font-size: 24px; font-weight: 800; color: #0F172A; margin-bottom: 8px; }}
.info-box p {{ font-size: 20px; line-height: 1.45; color: #334155; }}

/* Scene 4 & 5 */
.two-cols {{ display: flex; gap: 28px; flex: 1; align-items: stretch; }}
.eval-col {{ flex: 1; background: #FFFFFF; border: 1px solid #CBD5E1; border-top: 8px solid #059669; border-radius: 18px; padding: 26px 28px; display: flex; flex-direction: column; gap: 16px; }}
.eval-col.warn {{ border-top-color: #D97706; }}
.eval-col.blue {{ border-top-color: #0284C7; }}
.eval-col.purple {{ border-top-color: #6366F1; }}
.eval-col h2 {{ font-size: 28px; font-weight: 800; color: #0F172A; margin-bottom: 4px; }}
.e-item {{ background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 16px 20px; font-size: 20px; line-height: 1.45; color: #1E293B; }}
.eval-col.warn .e-item {{ background: #FFFBEB; border-color: #FDE68A; }}
.eval-col.purple .e-item {{ background: #EEF2FF; border-color: #C7D2FE; }}

/* Scene 6 */
.matrix-img {{ width: 1320px; height: 730px; }}

/* Scene 7 */
.results-grid {{ display: flex; gap: 28px; flex: 1; align-items: stretch; }}
.res-card {{ flex: 1; background: #FFFFFF; border: 1px solid #CBD5E1; border-radius: 18px; padding: 18px; display: flex; flex-direction: column; gap: 12px; }}
.res-lbl {{ font-size: 20px; font-weight: 800; color: #0F172A; }}
.res-img {{ flex: 1; border-radius: 14px; overflow: hidden; display: flex; align-items: center; justify-content: center; background: #0F172A; padding: 8px; }}
.res-img img {{ width: 100%; height: 100%; object-fit: contain; }}

/* Scene 8 */
.demo-handoff {{ flex: 1; display: flex; flex-direction: column; gap: 24px; justify-content: center; }}
.demo-cards {{ display: flex; gap: 24px; flex: 1; align-items: stretch; }}
.d-card {{ flex: 1; background: #FFFFFF; border: 1px solid #CBD5E1; border-top: 8px solid #0284C7; border-radius: 18px; padding: 26px; display: flex; flex-direction: column; justify-content: space-between; }}
.d-card.teal {{ border-top-color: #0D9488; }}
.d-card.green {{ border-top-color: #059669; }}
.d-tag {{ display: inline-block; align-self: flex-start; font-size: 16px; font-weight: 800; padding: 6px 14px; border-radius: 999px; background: #E0F2FE; color: #0369A1; margin-bottom: 14px; }}
.d-card.teal .d-tag {{ background: #CCFBF1; color: #0F766E; }}
.d-card.green .d-tag {{ background: #DCFCE7; color: #15803D; }}
.d-card h3 {{ font-size: 28px; font-weight: 800; color: #0F172A; margin-bottom: 12px; }}
.d-card p {{ font-size: 21px; line-height: 1.48; color: #334155; margin-bottom: 18px; flex: 1; }}
.d-card code {{ display: block; background: #0F172A; color: #38BDF8; font-family: Consolas, monospace; font-size: 18px; padding: 14px 16px; border-radius: 12px; line-height: 1.45; }}
.closing-bar {{ background: #0F172A; border-radius: 18px; padding: 22px 30px; display: flex; justify-content: space-between; align-items: center; gap: 20px; }}
.cb-title {{ font-size: 21px; font-weight: 700; color: #F8FAFC; }}
.cb-badge {{ background: #10B981; color: #FFFFFF; font-size: 17px; font-weight: 800; padding: 12px 22px; border-radius: 999px; white-space: nowrap; }}

/* Subtitle bar */
.sub-bar {{
  margin-top: 18px; background: #0F172A; color: #F8FAFC;
  border-radius: 16px; padding: 18px 28px; text-align: center;
  font-size: 23px; font-weight: 600; line-height: 1.38;
  border: 1px solid #334155;
}}
</style>
</head>
<body>
<div class="frame">
  <div class="topbar">
    <div class="kicker">{kicker}</div>
    <div class="safety">SIMULATED LAB — 127.0.0.1 ONLY</div>
  </div>
  <h1 class="scene-title {title_cls}">{title}</h1>
  <div class="body-wrap">
    {body_html}
  </div>
  <div class="sub-bar">{subtitle}</div>
</div>
</body>
</html>
"""


async def _synthesize_all(scenes: list[Scene], tmp_dir: Path) -> list[Path]:
    # Force IPv4 on aiohttp TCPConnector so broken IPv6 routes don't reset Bing TTS TLS.
    orig_init = aiohttp.TCPConnector.__init__

    def _ipv4_connector_init(self, *args, **kwargs):
        kwargs.setdefault("family", socket.AF_INET)
        return orig_init(self, *args, **kwargs)

    aiohttp.TCPConnector.__init__ = _ipv4_connector_init
    try:
        mp3_paths: list[Path] = []
        for s in scenes:
            mp3_out = tmp_dir / f"scene_{s.idx:02d}.mp3"
            last_exc: Exception | None = None
            for attempt in range(3):
                try:
                    communicate = edge_tts.Communicate(s.tts_text, VOICE)
                    await communicate.save(str(mp3_out))
                    last_exc = None
                    break
                except Exception as exc:
                    last_exc = exc
                    await asyncio.sleep(0.5 * (attempt + 1))
            if last_exc is not None:
                raise last_exc
            mp3_paths.append(mp3_out)
        return mp3_paths
    finally:
        aiohttp.TCPConnector.__init__ = orig_init


def _probe_duration(ffmpeg_exe: str, media_path: Path) -> float:
    proc = subprocess.run(
        [ffmpeg_exe, "-i", str(media_path)],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        check=False,
    )
    match = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", proc.stderr)
    if not match:
        raise RuntimeError(f"Could not parse duration for {media_path}:\n{proc.stderr}")
    hrs, mins, secs = int(match.group(1)), int(match.group(2)), float(match.group(3))
    return hrs * 3600.0 + mins * 60.0 + secs


def _fmt_ts(sec: float, vtt: bool = False) -> str:
    ms_total = max(0, int(round(sec * 1000)))
    hrs = ms_total // 3_600_000
    ms_total %= 3_600_000
    mins = ms_total // 60_000
    ms_total %= 60_000
    secs = ms_total // 1000
    ms = ms_total % 1000
    sep = "." if vtt else ","
    return f"{hrs:02d}:{mins:02d}:{secs:02d}{sep}{ms:03d}"


def build_video() -> None:
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()

    with tempfile.TemporaryDirectory(prefix="wsb_video_") as tmp_str:
        tmp_dir = Path(tmp_str)
        replay_shot = tmp_dir / "replay_capture.png"

        # 1. Capture a real screenshot of reports/v2-demo-pack/replay.html at the replay results moment
        with sync_playwright() as p:
            browser = p.chromium.launch()
            rpage = browser.new_page(viewport={"width": 1920, "height": 1080})
            replay_url = (V2_PACK_DIR / "replay.html").resolve().as_uri() + "?record=1"
            rpage.goto(replay_url, wait_until="load")
            rpage.wait_for_function("() => Boolean(window.__demoReady)")
            rpage.evaluate("() => window.__setTime(Math.max(0, (window.__demoTotal || 202) - 48))")
            rpage.wait_for_timeout(300)
            rpage.screenshot(path=str(replay_shot))
            browser.close()

        scenes = _build_scenes(replay_shot)

        # 2. Synthesize AI voiceover MP3 for each scene via edge-tts
        print("[2/5] Synthesizing AI narration via edge-tts...", flush=True)
        mp3_paths = asyncio.run(_synthesize_all(scenes, tmp_dir))
        print(f"      Synthesized {len(mp3_paths)} MP3 clips.", flush=True)

        # 3. Render 1920x1080 PNG frames via Playwright
        print("[3/5] Rendering 1920x1080 scene frames via Playwright...", flush=True)
        frame_paths: list[Path] = []
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_page(viewport={"width": 1920, "height": 1080})
            for s in scenes:
                html_file = tmp_dir / f"scene_{s.idx:02d}.html"
                title_cls = "hidden" if s.idx == 1 else ""
                rendered_html = SCENE_HTML_TEMPLATE.format(
                    kicker=html.escape(s.kicker),
                    title=html.escape(s.title),
                    title_cls=title_cls,
                    body_html=s.body_html,
                    subtitle=html.escape(s.subtitle_text),
                )
                html_file.write_text(rendered_html, encoding="utf-8")
                page.goto(html_file.resolve().as_uri(), wait_until="networkidle")
                page.wait_for_timeout(150)
                png_out = tmp_dir / f"scene_{s.idx:02d}.png"
                page.screenshot(path=str(png_out))
                frame_paths.append(png_out)
            browser.close()

        # 4. Encode frame-accurate MP4 segment per scene & record exact clip durations
        clip_paths: list[Path] = []
        timings: list[tuple[float, float, str]] = []
        cursor = 0.0

        for s, frame_png, audio_mp3 in zip(scenes, frame_paths, mp3_paths):
            raw_audio_dur = _probe_duration(ffmpeg_exe, audio_mp3)
            target_dur = raw_audio_dur + TAIL_PAD_SEC
            clip_out = tmp_dir / f"clip_{s.idx:02d}.mp4"
            cmd = [
                ffmpeg_exe,
                "-y",
                "-loop", "1",
                "-framerate", "30",
                "-i", str(frame_png),
                "-i", str(audio_mp3),
                "-af", f"apad=pad_dur={TAIL_PAD_SEC + 0.5:.2f}",
                "-t", f"{target_dur:.3f}",
                "-c:v", "libx264",
                "-preset", "veryfast",
                "-tune", "stillimage",
                "-crf", "20",
                "-pix_fmt", "yuv420p",
                "-r", "30",
                "-c:a", "aac",
                "-b:a", "192k",
                "-ar", "48000",
                "-ac", "2",
                str(clip_out),
            ]
            subprocess.run(cmd, check=True, capture_output=True)
            actual_clip_dur = _probe_duration(ffmpeg_exe, clip_out)
            timings.append((cursor, cursor + actual_clip_dur, s.subtitle_text))
            cursor += actual_clip_dur
            clip_paths.append(clip_out)

        # 5. Concatenate clips cleanly into final MP4 (+faststart)
        concat_file = tmp_dir / "concat.txt"
        concat_lines = [f"file '{c.as_posix()}'" for c in clip_paths]
        concat_file.write_text("\n".join(concat_lines) + "\n", encoding="utf-8")

        subprocess.run(
            [
                ffmpeg_exe,
                "-y",
                "-f", "concat",
                "-safe", "0",
                "-i", str(concat_file),
                "-c", "copy",
                "-movflags", "+faststart",
                str(OUT_MP4),
            ],
            check=True,
            capture_output=True,
        )

    # 6. Write synchronized SRT & VTT
    srt_blocks: list[str] = []
    vtt_blocks: list[str] = ["WEBVTT", ""]
    for i, (t_start, t_end, text) in enumerate(timings, start=1):
        srt_blocks.append(f"{i}\n{_fmt_ts(t_start, vtt=False)} --> {_fmt_ts(t_end, vtt=False)}\n{text}\n")
        vtt_blocks.append(f"{_fmt_ts(t_start, vtt=True)} --> {_fmt_ts(t_end, vtt=True)}\n{text}\n")

    OUT_SRT.write_text("\n".join(srt_blocks), encoding="utf-8")
    OUT_VTT.write_text("\n".join(vtt_blocks), encoding="utf-8")

    # 7. Verify final MP4 duration, streams, and audible volume
    final_dur = _probe_duration(ffmpeg_exe, OUT_MP4)
    vol_proc = subprocess.run(
        [ffmpeg_exe, "-i", str(OUT_MP4), "-af", "volumedetect", "-f", "null", "NUL"],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        check=False,
    )
    print(f"Built MP4: {OUT_MP4} ({OUT_MP4.stat().st_size} bytes)")
    print(f"Total duration: {final_dur:.2f}s (limit <= 300.00s)")
    for line in vol_proc.stderr.splitlines():
        if any(tok in line for tok in ("Duration:", "Stream #", "mean_volume", "max_volume")):
            print(" ", line.strip())

    if final_dur > 300.0:
        raise RuntimeError(f"Video duration {final_dur:.2f}s exceeds 300s limit!")


if __name__ == "__main__":
    build_video()
