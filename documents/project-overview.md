# Floating Desktop AI Animation Shortcut — Project Overview

Desktop floating AI & quick-launch shortcut widget anchored by a flexible spring thread along the top edge of the desktop.

## Implemented Features

- **Top-Pinned Elastic Thread & Floating Pendant**:
  - Hangs from the top edge (`Top-Left`, `Top-Center`, or `Top-Right`) on a dynamic quadratic-Bezier SVG cord.
  - Per-shape attachment calibration (`SHAPE_ATTACH_RATIO`) and `transform-origin` pivoting keep every shape seamlessly connected to the thread, with the Rocket icon rotated upright (`-45deg`) into the cord.
  - Supports full-desktop pulling with underdamped spring bounce-back on release (`useFloatingAnimation`) and GPU-composited per-shape idle animations (twinkle, gleam, heartbeat, cat bob, bot scan, rocket hover, bolt pulse, bloom breathe, sphere highlight shimmer), honoring `prefers-reduced-motion`.
  - Uses a transparent click-through Electron overlay (`setIgnoreMouseEvents(true, { forward: true })`) with a warm light cream/linen UI container palette (`tokens.css`) and no outer hover ring.
- **Radial Circle Menu**:
  - Clicking the pendant (or using the configured global hotkey, default `Ctrl+Shift+Space`) fans out 4 staggered circular icon buttons: **Customize**, **Settings**, **Shortcuts**, and **Ask AI** (mirroring/centering automatically by dock position).
- **Pendant Customization & Shape Generation**:
  - Switch between downloaded 3D icon pendants (**Star**, **Gem**, **Heart**, **Cat**, **Bot**, **Rocket**, **Bolt**), the 3D studio-lit **Ball** sphere, and the procedural **Generated** shape (**✦ Generate New**) with a radial circle-bomb burst & spring pop-in transition.
  - Configure realistic color presets or a custom color picker, sphere label, and size (`44px`–`76px`), persisted in `localStorage`.
- **Desktop & Behavior Settings**:
  - Adjust **Desktop Position** (`Top-Left`, `Top-Center`, `Top-Right`), **Thread Length** (`24px`–`100px`), **Resting Opacity** (`45%`–`100%`), **Bounce Feel** (`Calm`, `Bouncy`, `Super Elastic`), **Global Hotkey** (`Ctrl+Shift+Space`, `Alt+Space`, `Ctrl+Alt+A`, `F9`), **Idle Sway**, **Always on Top**, **Reset defaults**, and **Quit Widget**.
- **Desktop Shortcuts & App Launchers**:
  - One-click launchers with downloaded icons (**File Explorer**, **Chrome Browser**) plus **+ Add** / remove support for app presets (**Notepad**, **Terminal**, **Calculator**, **Windows Settings**), websites, folders, and custom executables via native **Browse** dialog (persisted in `backend/data/shortcuts.json`).
- **Ask AI Assistant (Online + Offline Detection)**:
  - Multi-turn chat interface with **Enter** to send, **Copy**, **Clear**, starter prompts, and inline **AI Setup** for **Auto**, **OpenAI**, **Gemini**, **Ollama**, or **Built-in** fallback.
  - Checks internet connectivity (`navigator.onLine` + backend TCP probe) and displays **"Connect to internet"** when offline in online/auto modes.

## Docs

- [architecture.md](architecture.md): Frontend, Electron IPC, asset layout, and FastAPI backend architecture.
