---
name: video-html-recorder
description: Record HTML video players to MP4 via frame-stepping with Playwright+ffmpeg. Use when capturing video.html output, debugging rendered frames, or producing MP4 from browser-based video players.
---
# Video HTML Recorder

## Requirements
- Playwright (auto-resolved local/global) — chromium cache at `~/.cache/ms-playwright/`
- ffmpeg on PATH (`/usr/bin/ffmpeg` confirmed)

## Usage
```bash
node record.mjs                          # 30fps, video.html → out/video.mp4
node record.mjs --fps 60                 # higher framerate
node record.mjs --out out/custom.mp4     # custom output
node record.mjs --url "file:///abs/path/video.html?t=0&ui=0"
node record.mjs --keep-frames            # keep PNGs in out/frames/
```

## Pipeline
1. Launch headless Chromium 1920×1080 (deviceScaleFactor 1, --no-sandbox)
2. Load page with `?autoplay=0&ui=0`
3. Wait for `window.__video` API, read `state.duration` + `VIDEO_SCENES`
4. Per frame: `window.__video.seek(i/fps)` → PNG screenshot
5. Pipe PNGs to ffmpeg: libx264, preset slow, CRF 18, yuv420p, faststart
6. Clean frames unless `--keep-frames`

## Page Contract
- `window.__video.seek(seconds)` — synchronous seek
- `window.__video.state.duration` — total seconds
- `window.VIDEO_SCENES` (optional) — `[{id, duration}]` for logging

## Troubleshooting
- **playwright not found**: `npm i -D playwright` or `npm i -g @playwright/test`
- **duration NaN**: player failed to boot, check console errors in output
- **Blank frames**: increase `waitForTimeout(500)` in record.mjs
- **ffmpeg errors**: verify `ffmpeg -version` on PATH
