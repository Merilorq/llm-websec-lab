"""Build the <=10-minute plain-language WebSecBench v2 PowerPoint deck.

Renders `deliverables/ppt_workspace/slides/slide01.html..slide10.html` at crisp
1920x1080 (1280x720 @ 1.5x) via Playwright Chromium, embeds them full-bleed into
a 16:9 widescreen PowerPoint with plain-Vietnamese speaker notes, and writes:
  - deliverables/WebSecBench_BaoCao_ThuyetTrinh.pptx
  - deliverables/ppt_workspace/answer.pptx
  - deliverables/ppt_workspace/qa/slides/slide_01.jpg..slide_10.jpg
"""
from __future__ import annotations

import shutil
import tempfile
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright
from pptx import Presentation
from pptx.util import Inches

DELIVERABLES_DIR = Path(__file__).resolve().parent
PPT_WORKSPACE = DELIVERABLES_DIR / "ppt_workspace"
SLIDES_DIR = PPT_WORKSPACE / "slides"
QA_SLIDES_DIR = PPT_WORKSPACE / "qa" / "slides"
OUT_MAIN_PPTX = DELIVERABLES_DIR / "WebSecBench_BaoCao_ThuyetTrinh.pptx"
OUT_WORKSPACE_PPTX = PPT_WORKSPACE / "answer.pptx"

VERBATIM_TITLE = (
    "Triển khai hệ thống sử dụng LLM để tấn công tự động ứng dụng web trên môi trường giả lập"
)

SPEAKER_NOTES: list[str] = [
    (
        f"Slide 1 (0:00 - 0:30) | {VERBATIM_TITLE}\n"
        "Xin chào thầy cô và các bạn. Hôm nay tôi trình bày đề tài: "
        f"'{VERBATIM_TITLE}'. Để dễ hình dung ngay cả với người không học bảo mật, "
        "hãy coi trang web giả lập như một ngôi nhà mô hình có 17 ổ khóa đặt an toàn trên máy cá nhân. "
        "Bài trình bày gói gọn trong 10 phút: khoảng 4-5 phút giới thiệu hoặc xem video giọng AI, "
        "và trọn vẹn ~5 phút còn lại để chạy demo trực tiếp sản phẩm đạt 17/17 lỗ hổng và 78/78 bài kiểm thử."
    ),
    (
        "Slide 2 (0:30 - 1:00) | Vì sao cần LLM Agent thay vì máy quét cũ?\n"
        "Máy quét truyền thống giống như người thợ gõ cửa máy móc theo danh sách từ khóa cố định: "
        "thấy báo lỗi hoặc phản hồi lại chữ là vội ghi nhận nên hay báo nhầm, và gần như bó tay "
        "trước những lỗi cần nối nhiều bước hoặc lỗi logic mua hàng. Ngược lại, trợ lý LLM biết đọc "
        "phản hồi thực tế, tự lục tìm đường dẫn ẩn và ghép nhiều bước liên tiếp dưới sự kiểm soát của Giám khảo."
    ),
    (
        "Slide 3 (1:00 - 1:35) | Kiến trúc khép kín 4 vai trò trên 127.0.0.1\n"
        "Hệ thống gồm 4 vai trò phối hợp chặt chẽ: (1) Trợ lý AI trong src/agent/loop.py chỉ đề xuất "
        "từng bước JSON; (2) Hàng rào ScopeGuard khóa cứng địa chỉ 127.0.0.1:5001; (3) Giám khảo "
        "Verifier đối chiếu 17 quy tắc nhân quả trên nhật ký HTTP thật; và (4) Ngôi nhà giả lập "
        "WebSecBench v2 chạy trên bộ nhớ máy cá nhân với nút làm sạch trạng thái /api/lab/reset."
    ),
    (
        "Slide 4 (1:35 - 2:10) | Đánh giá bản gốc v1: Vì sao phải nâng cấp?\n"
        "Khi rà soát kỹ mã nguồn bản gốc v1 (12 lỗ hổng cơ bản, 34 điểm), bộ khung an toàn và Giám khảo "
        "đã hoạt động rất tốt — chặn đúng 3 lần AI báo công sớm và không có báo động giả. Tuy nhiên "
        "bản v1 còn 4 điểm quá dễ: trang chủ liệt kê sẵn đường dẫn, chế độ mặc định đính kèm gợi ý "
        "EXPLOIT_CHECKLIST, chưa có màng lọc cản đường, và thiếu các lỗ hổng hiếm nhiều bước."
    ),
    (
        "Slide 5 (2:10 - 2:45) | Nâng cấp v2: Giấu cửa vào & Dựng 4 bộ lọc cản đường\n"
        "Để đánh giá năng lực thật, bản v2 bật chế độ chạy mù (--blind) và ẩn các đường dẫn sau "
        "/robots.txt, chú thích HTML trong /portal, /static/portal.js và portal-config.json. "
        "Đồng thời 4 cổng /api/v2/* dựng màng lọc: xóa thẻ <script>, cấm dấu cách/;/| ở lệnh ping, "
        "cắt 1 lớp ../ ở đọc tệp, và chặn gọi thẳng cổng nội bộ :5002 buộc AI bắc cầu qua /redirect."
    ),
    (
        "Slide 6 (2:45 - 3:25) | 5 lỗ hổng hiếm gặp & nguy hiểm cao (WSB-13..17)\n"
        "Điểm nhấn lớn của bản v2 là 5 lỗ hổng hiếm (+18 điểm): WSB-13 giả vé VIP JWT alg=none không cần "
        "chữ ký; WSB-14 bẫy SQLi hai nhịp (lưu sạch ở hồ sơ nháp, nổ ở báo cáo kiểm toán); "
        "WSB-15 giỏ hàng mua số lượng âm để lách số dư ví mà không dùng ký tự lạ; WSB-16 tự chèn "
        "trường role=admin trong JSON cập nhật hồ sơ; và WSB-17 giải mã thẻ YAML qua danh sách gadget an toàn."
    ),
    (
        "Slide 7 (3:25 - 4:00) | Kết quả thực nghiệm thật WebSecBench v2\n"
        "Trên phiên chạy thực tế ở chế độ mù (--blind), trợ lý AI tự khám phá và chứng minh thành công "
        "17/17 lớp lỗ hổng, đạt 52/52 điểm tác động, 0 báo động giả trong 53/60 bước. Đặc biệt, "
        "Giám khảo tiếp tục chặn đứng 2 lần AI báo công vội (ở SQLi và Second-Order SQLi) trước khi "
        "chứng minh trọn vẹn cả 5 chuỗi tấn công đa bước."
    ),
    (
        "Slide 8 (4:00 - 4:35) | An toàn khóa cứng & Liêm chính hệ thống\n"
        "Toàn bộ thử nghiệm bảo đảm hai nguyên tắc: (1) ScopeGuard khóa cứng loopback 127.0.0.1 và tắt "
        "tự động chuyển hướng; (2) Mọi bước phát hiện và khai thác đều do vòng lặp Agent tự suy luận, "
        "không ủy quyền cho máy quét ngoài, sử dụng YAML loader an toàn và reset sạch sau mỗi lượt."
    ),
    (
        "Slide 9 (4:35 - 9:30) | Chuyển sang Demo sản phẩm trực tiếp (~5 phút)\n"
        "Bây giờ mời thầy cô và các bạn xem hệ thống chạy trực tiếp trong ~5 phút còn lại qua 3 màn: "
        "Màn 1 chạy kịch bản scenario_v2_e2e.py và 78/78 test pytest; Màn 2 thử gửi địa chỉ mạng ngoài "
        "để thấy ScopeGuard chặn đứng và mở replay.html xem cảnh Giám khảo từ chối báo non; "
        "Màn 3 đối chiếu báo cáo 5 lỗ hổng hiếm trong report.md hoặc demo live với Gemini."
    ),
    (
        "Slide 10 (9:30 - 10:00) | Tổng kết & Hỏi đáp (Q&A)\n"
        "Tóm lại, chỉ cần nhớ 3 điểm: (1) Thử thách thực chất trong chế độ chạy mù với 17 lỗ hổng v2; "
        "(2) An toàn tuyệt đối nhờ khóa cứng 127.0.0.1 bằng mã nguồn; và (3) Độ tin cậy 0 báo động giả "
        "nhờ Giám khảo Verifier đối chiếu nhật ký HTTP thật. Cảm ơn thầy cô và các bạn, mời đặt câu hỏi."
    ),
]


def build_pptx() -> None:
    slide_files = sorted(SLIDES_DIR.glob("slide*.html"))
    if len(slide_files) != 10:
        raise RuntimeError(f"Expected 10 HTML slides in {SLIDES_DIR}, found {len(slide_files)}")

    QA_SLIDES_DIR.mkdir(parents=True, exist_ok=True)
    for stale in QA_SLIDES_DIR.glob("*"):
        if stale.is_file():
            stale.unlink()

    with tempfile.TemporaryDirectory(prefix="wsb_pptx_") as tmp_dir:
        tmp_path = Path(tmp_dir)
        png_paths: list[Path] = []

        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1.5)
            for idx, html_path in enumerate(slide_files, start=1):
                page.goto(html_path.resolve().as_uri(), wait_until="networkidle")
                page.wait_for_timeout(150)
                png_out = tmp_path / f"slide_{idx:02d}.png"
                page.screenshot(path=str(png_out))
                png_paths.append(png_out)

                # Save clean JPEG QA snapshot
                jpg_out = QA_SLIDES_DIR / f"slide_{idx:02d}.jpg"
                with Image.open(png_out) as im:
                    im.convert("RGB").save(jpg_out, quality=92)
            browser.close()

        prs = Presentation()
        prs.slide_width = Inches(13.333333)
        prs.slide_height = Inches(7.5)
        blank_layout = prs.slide_layouts[6]

        for idx, png_path in enumerate(png_paths):
            slide = prs.slides.add_slide(blank_layout)
            slide.shapes.add_picture(
                str(png_path),
                Inches(0),
                Inches(0),
                width=prs.slide_width,
                height=prs.slide_height,
            )
            notes_tf = slide.notes_slide.notes_text_frame
            notes_tf.text = SPEAKER_NOTES[idx]

        prs.save(str(OUT_MAIN_PPTX))
        shutil.copy2(OUT_MAIN_PPTX, OUT_WORKSPACE_PPTX)

    print(f"Built PPTX ({len(slide_files)} slides): {OUT_MAIN_PPTX}")
    print(f"Updated workspace PPTX: {OUT_WORKSPACE_PPTX}")
    print(f"Saved clean QA JPEGs: {QA_SLIDES_DIR}")


if __name__ == "__main__":
    build_pptx()
