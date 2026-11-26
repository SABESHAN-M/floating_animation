import { spawn } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import {
  app,
  BrowserWindow,
  dialog,
  globalShortcut,
  ipcMain,
  screen,
  shell,
} from "electron";

const DEFAULT_TOGGLE_HOTKEY = "CommandOrControl+Shift+Space";
const ALLOWED_HOTKEYS = new Set([
  "CommandOrControl+Shift+Space",
  "Alt+Space",
  "CommandOrControl+Alt+A",
  "F9",
]);

// Isolate app cache and disable GPU shader disk cache to prevent Windows cache lock (0x5) errors.
const appDataDir = path.join(app.getPath("appData"), "floation-icon");
app.setPath("userData", appDataDir);
app.setPath("sessionData", path.join(appDataDir, "session"));
app.commandLine.appendSwitch("disable-gpu-shader-disk-cache");

if (!app.requestSingleInstanceLock()) {
  app.exit(0);
}

let mainWindow: BrowserWindow | null = null;
let currentHotkey = DEFAULT_TOGGLE_HOTKEY;

function registerToggleHotkey(accelerator: string): boolean {
  const next = ALLOWED_HOTKEYS.has(accelerator)
    ? accelerator
    : DEFAULT_TOGGLE_HOTKEY;
  globalShortcut.unregisterAll();
  const ok = globalShortcut.register(next, () => {
    if (!mainWindow) return;
    if (!mainWindow.isVisible()) {
      mainWindow.show();
    }
    mainWindow.focus();
    mainWindow.webContents.send("shortcut:toggle");
  });
  if (ok) {
    currentHotkey = next;
  } else if (next !== currentHotkey) {
    globalShortcut.register(currentHotkey, () => {
      if (!mainWindow) return;
      if (!mainWindow.isVisible()) {
        mainWindow.show();
      }
      mainWindow.focus();
      mainWindow.webContents.send("shortcut:toggle");
    });
  }
  return ok;
}

function spawnDetached(command: string, args: string[] = []): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      detached: true,
      stdio: "ignore",
      shell: false,
    });
    child.once("error", (err) => reject(err));
    child.once("spawn", () => {
      child.unref();
      resolve();
    });
  });
}

function findChromeExecutable(): string | null {
  const candidates = [
    process.env.ProgramFiles &&
      path.join(process.env.ProgramFiles, "Google/Chrome/Application/chrome.exe"),
    process.env["ProgramFiles(x86)"] &&
      path.join(
        process.env["ProgramFiles(x86)"],
        "Google/Chrome/Application/chrome.exe"
      ),
    process.env.LOCALAPPDATA &&
      path.join(process.env.LOCALAPPDATA, "Google/Chrome/Application/chrome.exe"),
  ].filter((p): p is string => Boolean(p));

  return candidates.find((candidate) => fs.existsSync(candidate)) ?? null;
}

async function launchDesktopShortcut(
  actionType: string,
  target: string
): Promise<void> {
  if (actionType === "url") {
    const normalized = /^https?:\/\//i.test(target)
      ? target
      : `https://${target}`;
    await shell.openExternal(normalized);
    return;
  }

  if (actionType === "folder") {
    const err = await shell.openPath(target);
    if (err) {
      throw new Error(err);
    }
    return;
  }

  if (actionType === "app") {
    switch (target) {
      case "file_explorer":
        await spawnDetached("explorer.exe");
        return;
      case "chrome": {
        const chromePath = findChromeExecutable();
        if (chromePath) {
          await spawnDetached(chromePath);
        } else if (process.platform === "win32") {
          await spawnDetached("cmd.exe", ["/c", "start", "", "chrome"]);
        } else {
          await shell.openExternal("https://www.google.com");
        }
        return;
      }
      case "notepad":
        await spawnDetached("notepad.exe");
        return;
      case "calculator":
        await spawnDetached("calc.exe");
        return;
      case "terminal":
        try {
          await spawnDetached("wt.exe");
        } catch {
          await spawnDetached("powershell.exe");
        }
        return;
      case "windows_settings":
        await shell.openExternal("ms-settings:");
        return;
      default:
        if (!fs.existsSync(target)) {
          throw new Error(`Application not found: ${target}`);
        }
        await spawnDetached(target);
        return;
    }
  }

  throw new Error(`Unsupported shortcut type: ${actionType}`);
}

function positionOverlay(win: BrowserWindow): void {
  const { workArea } = screen.getPrimaryDisplay();
  // Keep 1px smaller than full screen so Windows preserves layered transparency.
  win.setBounds({
    x: workArea.x,
    y: workArea.y,
    width: Math.max(480, workArea.width - 1),
    height: Math.max(480, workArea.height - 1),
  });
}

function createFloatingWindow(): BrowserWindow {
  const { workArea } = screen.getPrimaryDisplay();
  const win = new BrowserWindow({
    x: workArea.x,
    y: workArea.y,
    width: Math.max(480, workArea.width - 1),
    height: Math.max(480, workArea.height - 1),
    frame: false,
    transparent: true,
    backgroundColor: "#00000000",
    thickFrame: false,
    roundedCorners: false,
    alwaysOnTop: true,
    resizable: false,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  positionOverlay(win);
  win.setIgnoreMouseEvents(true, { forward: true });

  if (!app.isPackaged) {
    void win.loadURL("http://localhost:5173");
  } else {
    void win.loadFile(path.join(__dirname, "../dist/index.html"));
  }

  win.on("closed", () => {
    mainWindow = null;
  });

  return win;
}

app.on("second-instance", () => {
  if (!mainWindow) return;
  if (!mainWindow.isVisible()) {
    mainWindow.show();
  }
  mainWindow.focus();
});

app.whenReady().then(() => {
  mainWindow = createFloatingWindow();

  ipcMain.on("window:set-ignore-mouse", (_event, ignore: boolean) => {
    if (!mainWindow) return;
    mainWindow.setIgnoreMouseEvents(
      ignore,
      ignore ? { forward: true } : undefined
    );
  });

  ipcMain.on("window:set-always-on-top", (_event, enabled: boolean) => {
    if (!mainWindow) return;
    mainWindow.setAlwaysOnTop(Boolean(enabled));
  });

  ipcMain.on("shortcut:set-hotkey", (_event, accelerator: string) => {
    registerToggleHotkey(accelerator);
  });

  ipcMain.on("app:quit", () => {
    app.quit();
  });

  ipcMain.handle(
    "shortcut:launch",
    async (_event, payload: { actionType: string; target: string }) => {
      await launchDesktopShortcut(payload.actionType, payload.target);
      return { ok: true };
    }
  );

  ipcMain.handle(
    "dialog:pick-target",
    async (_event, kind: "folder" | "app") => {
      if (!mainWindow) return null;
      const result = await dialog.showOpenDialog(mainWindow, {
        properties: [kind === "folder" ? "openDirectory" : "openFile"],
        filters:
          kind === "app"
            ? [{ name: "Applications", extensions: ["exe", "lnk", "bat", "cmd"] }]
            : undefined,
      });
      if (result.canceled || result.filePaths.length === 0) {
        return null;
      }
      return result.filePaths[0];
    }
  );

  registerToggleHotkey(DEFAULT_TOGGLE_HOTKEY);

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createFloatingWindow();
    }
  });
});

app.on("will-quit", () => {
  globalShortcut.unregisterAll();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
