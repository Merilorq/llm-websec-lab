"""Render reports/demo-pack/replay.html into a 1920x1080 video.

    python demo/make_video.py --pack reports/demo-pack --out reports/demo-pack/demo.mp4

Recording is real-time in headless Chromium via Playwright (WebM), then encoded
to H.264 MP4 30 fps with ffmpeg (uses imageio-ffmpeg's bundled binary if the
system has no ffmpeg). Without any ffmpeg the WebM recording is kept instead.
"""
from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VIEWPORT = {"width": 1920, "height": 1080}


def find_ffmpeg() -> str | None:
    try:
        import imageio_ffmpeg

        exe = imageio_ffmpeg.get_ffmpeg_exe()
        if exe and Path(exe).exists():
            return exe
    except Exception:  # noqa: BLE001 - optional dependency
        pass
    return shutil.which("ffmpeg")


def render_video(
    pack_dir: Path,
    out_path: Path,
    *,
    fps: int = 30,
    limit_seconds: int = 0,
    keep_webm: bool = False,
) -> Path:
    try:
        from playwright.sync_api import sync_playwright
    except ImportError as exc:
        raise SystemExit(
            "Playwright is not installed. Run: pip install -r requirements-demo.txt "
            "&& python -m playwright install chromium"
        ) from exc

    pack_dir = Path(pack_dir).resolve()
    out_path = Path(out_path).resolve()
    replay = pack_dir / "replay.html"
    if not replay.exists():
        raise SystemExit(f"Missing {replay}; build it first with python demo/run_demo.py")

    summary_file = pack_dir / "summary.json"
    summary = json.loads(summary_file.read_text(encoding="utf-8-sig")) if summary_file.exists() else {}
    total = float(summary.get("video_seconds") or 202)
    fps = int(fps or summary.get("video_fps") or 30)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    url = replay.as_uri() + "?auto=1&record=1"

    started = time.time()
    with tempfile.TemporaryDirectory(prefix="wsb-video-") as tmp:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(
                headless=True,
                args=[
                    "--disable-gpu",
                    "--hide-scrollbars",
                    "--mute-audio",
                    "--force-device-scale-factor=1",
                    "--disable-background-timer-throttling",
                    "--disable-renderer-backgrounding",
                ],
            )
            context = browser.new_context(
                viewport=VIEWPORT,
                device_scale_factor=1,
                record_video_dir=tmp,
                record_video_size=VIEWPORT,
            )
            page = context.new_page()
            page.goto(url, wait_until="load")
            page.wait_for_function("window.__demoReady === true", timeout=15_000)
            if limit_seconds:
                page.wait_for_timeout(int(limit_seconds * 1000) + 500)
            else:
                page.wait_for_function(
                    "window.__demoDone === true", timeout=int((total + 90) * 1000)
                )
            webm_path = Path(page.video.path())
            context.close()
            browser.close()

        raw_webm = pack_dir / "demo.webm" if keep_webm else Path(tmp) / "recording.webm"
        if not keep_webm:
            shutil.copyfile(webm_path, raw_webm)
        if raw_webm != webm_path and not raw_webm.exists():
            shutil.copyfile(webm_path, raw_webm)

        ffmpeg = find_ffmpeg()
        if not ffmpeg:
            fallback = out_path.with_suffix(".webm")
            shutil.copyfile(raw_webm, fallback)
            print(f"[warn] ffmpeg not found; kept WebM recording instead: {fallback}")
            return fallback

        cmd = [
            ffmpeg,
            "-y",
            "-i",
            str(raw_webm),
            "-r",
            str(fps),
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            "20",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            "-an",
            str(out_path),
        ]
        proc = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
        if proc.returncode != 0:
            print(proc.stderr[-2000:], file=sys.stderr)
            raise SystemExit(f"ffmpeg failed with exit code {proc.returncode}")
        if not keep_webm and raw_webm.exists() and raw_webm != webm_path:
            raw_webm.unlink(missing_ok=True)

    elapsed = time.time() - started
    size_mb = out_path.stat().st_size / (1024 * 1024) if out_path.exists() else 0
    print(f"video -> {out_path} ({size_mb:.1f} MB, rendered in {elapsed:.0f}s)")
    return out_path


def main() -> None:
    parser = argparse.ArgumentParser(description="Render the WebSecBench replay page to MP4")
    parser.add_argument("--pack", default=str(ROOT / "reports" / "demo-pack"))
    parser.add_argument("--out", default=None, help="output video (default: <pack>/demo.mp4)")
    parser.add_argument("--fps", type=int, default=0, help="output fps (default: timeline fps, 30)")
    parser.add_argument("--limit-seconds", type=int, default=0, help="debug: stop recording after N seconds")
    parser.add_argument("--keep-webm", action="store_true", help="keep the raw Playwright WebM as <pack>/demo.webm")
    args = parser.parse_args()

    pack = Path(args.pack)
    out = Path(args.out) if args.out else pack / "demo.mp4"
    render_video(pack, out, fps=args.fps, limit_seconds=args.limit_seconds, keep_webm=args.keep_webm)


if __name__ == "__main__":
    main()
