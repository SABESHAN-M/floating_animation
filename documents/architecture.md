# Architecture Overview

## Structure

- **Root Runner** (`package.json`, `scripts/dev.mjs`):
  - Launches both the Python FastAPI backend (`uvicorn`) and the Electron + Vite frontend in one command (`npm run dev`), stripping `ELECTRON_RUN_AS_NODE` and terminating child process trees cleanly on exit.

- **`frontend/`**: Electron + React + TypeScript + Vite desktop overlay.
  - `electron/main.ts` & `electron/preload.ts`:
    - Transparent, frameless, always-on-top click-through `BrowserWindow` (`setIgnoreMouseEvents`), isolated `userData`/`sessionData` cache with `disable-gpu-shader-disk-cache`, and single-instance lock (`requestSingleInstanceLock`).
    - Dynamic global hotkey registration (`shortcut:set-hotkey`), always-on-top toggle (`window:set-always-on-top`), app exit (`app:quit`), native file/folder picker (`dialog:pick-target`), and safe app/URL/folder launcher (`shortcut:launch` with `shell: false`).
  - `src/assets/icons/`: Locally downloaded SVG icon sets (`shapes/`, `menu/`, `shortcuts/`).
  - `src/styles/tokens.css` & `global.css`: Warm light cream/linen design tokens, dock-position flex layouts (`--left`, `--center`, `--right`), `prefers-reduced-motion` support, and `.interactive-hit` pass-through boundaries.
  - `src/hooks/useFloatingAnimation.ts`: `requestAnimationFrame` spring-damper physics (`translate3d`, `rotate`, `scale` + dynamic SVG cord path) anchored to each shape's attachment offset.
  - `src/hooks/useBallSettings.ts` & `src/types/ballSettings.ts`: Persisted pendant & behavior settings, realistic lighting palette builder (`buildBallPalette`), `SHAPE_ATTACH_RATIO`, and procedural SVG shape generator (`buildGeneratedSvgPath`).
  - `src/components/`: `FloatingOrb.tsx`, `OrbShapeSvg.tsx`, `CircleMenu.tsx`, `QuickPanel.tsx`, `BallSettingsPanel.tsx`, `ShortcutManager.tsx`, and `AskAIPanel.tsx`.
  - `src/services/aiClient.ts`: Typed HTTP client for `/api/ai/shortcuts`, `/api/ai/config`, and `/api/ai/prompt`.

- **`backend/`**: Python + FastAPI service.
  - `app/main.py`: FastAPI factory (`create_app`) with CORS middleware and `/api` router mounting.
  - `app/core/config.py`: Environment-backed `Settings` via `pydantic-settings`.
  - `app/api/routes/health.py`: `GET /api/health` liveness endpoint.
  - `app/api/routes/ai.py`: `GET/POST/DELETE /api/ai/shortcuts`, `GET/POST /api/ai/config`, and `POST /api/ai/prompt` (returns `503` `"Connect to internet"` when offline in online/auto mode).
  - `app/services/ai_service.py`: Shortcut persistence (`backend/data/shortcuts.json`), AI config persistence (`backend/data/ai_config.json`), internet connectivity probe (`check_internet`), async `httpx` callers for OpenAI/Gemini/Ollama, and safe AST math + time/date built-in fallback.
