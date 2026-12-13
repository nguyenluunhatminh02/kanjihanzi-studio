---
name: remotion-videos
description: Create, edit, and render Remotion videos (chat-system, chapter-1-video, system-design-video). Use when working with compositions, scenes, themes, video rendering, frame-stepping recording, or Remotion Studio in this workspace.
---
# Remotion Videos

## Workspace Layout
Three independent Remotion projects share root deps (`remotion@4.0.548`, `react@19.1.0`):
- `chat-system/` — AI chat explainer (warm cream/terracotta theme)
- `chapter-1-video/` — Chapter-based narrative with registry pattern
- `system-design-video/` — System design interview walkthroughs

Each has own `src/Root.tsx`, `remotion.config.ts`, `src/theme.ts`, `src/scenes/`.

## Conventions
- Compositions: 1920×1080, 30fps, `durationInFrames` from scene list sum
- Theme tokens: import `{colors, fonts}` from `../theme`, never hardcode hex
- Scene registration: export `sceneList` array `{id, component, durationInFrames}`
- Root pattern: map sceneList into per-scene `<Composition>` + master `<Composition id="Video">`
- Config: `Config.setVideoImageFormat("jpeg")`, `Config.setOverwriteOutput(true)`

## Commands
```bash
cd chat-system && npm run dev          # remotion studio
npm run build                           # remotion render Video out/video.mp4
npm run still -- --frame=30            # single frame PNG
node record.mjs --fps 60 --out out/video.mp4  # frame-step recording
```

## Adding a Scene
1. Create `src/scenes/YourScene.tsx` with `<AbsoluteFill>`, `<Sequence>`, `<interpolate>`
2. Import theme: `import { colors, fonts } from '../theme'`
3. Register in scene list (exported by `src/Video.tsx`)
4. Root auto-maps to `<Composition id="Scene-{id}">`

## Recording Pipeline (record.mjs)
- Page must expose `window.__video.seek(t)` and `window.__video.state.duration`
- Captures each frame via Playwright screenshot → pipes to ffmpeg H.264
- Use `--keep-frames` to debug individual PNGs in `out/frames/`

## Remotion Agent Skills
Run `npx remotion skills add` in project root to install official Remotion coding-agent skills.
