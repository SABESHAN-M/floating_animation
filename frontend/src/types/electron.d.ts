export interface ElectronAPI {
  platform: NodeJS.Platform;
  setIgnoreMouseEvents: (ignore: boolean) => void;
  setAlwaysOnTop: (enabled: boolean) => void;
  setGlobalHotkey: (accelerator: string) => void;
  quitApp: () => void;
  launchShortcut: (
    actionType: string,
    target: string
  ) => Promise<{ ok: boolean }>;
  pickShortcutTarget: (kind: "folder" | "app") => Promise<string | null>;
  onShortcutToggle: (callback: () => void) => () => void;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
