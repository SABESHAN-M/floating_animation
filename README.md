# Floating Desktop AI Animation Shortcut

Desktop floating AI & quick-launch shortcut widget built with **Electron + React + TypeScript + Vite** (`frontend/`) and **Python + FastAPI** (`backend/`).

## Quick Start

### 1. Install Dependencies (One-time)

**Backend (`backend/`):**

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

**Frontend (`frontend/`):**

```powershell
cd frontend
npm install
```

### 2. Run Frontend & Backend in One Command

From the project root (`s:\floation_icon`):

```powershell
npm run dev
```

This starts:
- **Backend** at `http://127.0.0.1:8000` (`GET /api/health`)
- **Frontend** Vite renderer at `http://localhost:5173` + Electron transparent floating overlay

### 3. Usage

- Click the floating pendant (or press `Ctrl+Shift+Space`) to fan out the circular menu:
  - **Customize**: Switch shapes (`Ball`, `Star`, `Gem`, `Heart`, `Cat`, `Bot`, `Rocket`, `Bolt`, `Generated` + `✦ Generate New`), color, label, and size.
  - **Settings**: Set desktop position (`Top-Left`, `Top-Center`, `Top-Right`), thread length, resting opacity, bounce feel, global hotkey, idle sway, always-on-top, or quit the widget.
  - **Shortcuts**: Launch **File Explorer**, **Chrome Browser**, or add custom apps, folders, and websites.
  - **Ask AI**: Multi-turn AI chat with **AI Setup** (OpenAI, Gemini, Ollama, or Auto/Built-in) and automatic **"Connect to internet"** offline detection.

See [documents/project-overview.md](documents/project-overview.md) and [documents/architecture.md](documents/architecture.md) for full details.
