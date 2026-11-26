import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("electronAPI", {
  platform: process.platform,
  setIgnoreMouseEvents: (ignore: boolean): void => {
    ipcRenderer.send("window:set-ignore-mouse", ignore);
  },
  setAlwaysOnTop: (enabled: boolean): void => {
    ipcRenderer.send("window:set-always-on-top", enabled);
  },
  setGlobalHotkey: (accelerator: string): void => {
    ipcRenderer.send("shortcut:set-hotkey", accelerator);
  },
  quitApp: (): void => {
    ipcRenderer.send("app:quit");
  },
  launchShortcut: (
    actionType: string,
    target: string
  ): Promise<{ ok: boolean }> => {
    return ipcRenderer.invoke("shortcut:launch", { actionType, target });
  },
  pickShortcutTarget: (kind: "folder" | "app"): Promise<string | null> => {
    return ipcRenderer.invoke("dialog:pick-target", kind);
  },
  onShortcutToggle: (callback: () => void): (() => void) => {
    const listener = () => callback();
    ipcRenderer.on("shortcut:toggle", listener);
    return () => {
      ipcRenderer.removeListener("shortcut:toggle", listener);
    };
  },
});
