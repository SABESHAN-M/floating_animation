import { FormEvent, useState } from "react";
import appIcon from "../assets/icons/shortcuts/app.svg";
import calculatorIcon from "../assets/icons/shortcuts/calculator.svg";
import chromeIcon from "../assets/icons/shortcuts/chrome.svg";
import fileExplorerIcon from "../assets/icons/shortcuts/file-explorer.svg";
import notepadIcon from "../assets/icons/shortcuts/notepad.svg";
import settingsIcon from "../assets/icons/shortcuts/settings.svg";
import terminalIcon from "../assets/icons/shortcuts/terminal.svg";
import webIcon from "../assets/icons/shortcuts/web.svg";
import {
  ShortcutActionType,
  ShortcutCreateInput,
  ShortcutItem,
} from "../services/aiClient";

interface ShortcutManagerProps {
  shortcuts: ShortcutItem[];
  loading: boolean;
  onLaunchShortcut: (item: ShortcutItem) => Promise<void>;
  onCreateShortcut: (payload: ShortcutCreateInput) => Promise<void>;
  onDeleteShortcut: (id: string) => Promise<void>;
}

type NewShortcutKind = "preset" | "url" | "folder" | "custom_app";

const TARGET_ICONS: Record<string, string> = {
  file_explorer: fileExplorerIcon,
  chrome: chromeIcon,
  notepad: notepadIcon,
  terminal: terminalIcon,
  calculator: calculatorIcon,
  windows_settings: settingsIcon,
};

function resolveShortcutIcon(actionType: ShortcutActionType, target: string): string {
  if (actionType === "url") return webIcon;
  if (actionType === "folder") return fileExplorerIcon;
  return TARGET_ICONS[target] ?? appIcon;
}

const APP_PRESETS = [
  { target: "file_explorer", label: "File Explorer" },
  { target: "chrome", label: "Chrome Browser" },
  { target: "notepad", label: "Notepad" },
  { target: "terminal", label: "Terminal" },
  { target: "calculator", label: "Calculator" },
  { target: "windows_settings", label: "Windows Settings" },
];

export function ShortcutManager({
  shortcuts,
  loading,
  onLaunchShortcut,
  onCreateShortcut,
  onDeleteShortcut,
}: ShortcutManagerProps) {
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<NewShortcutKind>("preset");
  const [label, setLabel] = useState("Notepad");
  const [target, setTarget] = useState("notepad");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const launchItems = shortcuts.filter((s) => s.action_type !== "ai_prompt");

  const handleKindChange = (nextKind: NewShortcutKind) => {
    setKind(nextKind);
    setFormError(null);
    if (nextKind === "preset") {
      setLabel("Notepad");
      setTarget("notepad");
    } else if (nextKind === "url") {
      setLabel("Google");
      setTarget("https://www.google.com");
    } else {
      setLabel("");
      setTarget("");
    }
  };

  const handleBrowse = async () => {
    if (!window.electronAPI) return;
    const picked = await window.electronAPI.pickShortcutTarget(
      kind === "folder" ? "folder" : "app"
    );
    if (!picked) return;
    setTarget(picked);
    if (!label.trim()) {
      const baseName = picked.split(/[/\\]/).filter(Boolean).pop() ?? "";
      setLabel(baseName.replace(/\.(exe|lnk)$/i, "").slice(0, 32));
    }
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    const cleanLabel = label.trim();
    const cleanTarget = target.trim();
    if (!cleanLabel || !cleanTarget || saving) return;

    const actionType: ShortcutActionType =
      kind === "url" ? "url" : kind === "folder" ? "folder" : "app";

    setSaving(true);
    setFormError(null);
    try {
      await onCreateShortcut({
        label: cleanLabel,
        action_type: actionType,
        target: cleanTarget,
      });
      setAdding(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Could not save shortcut"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="shortcut-manager">
      <div className="shortcut-manager__section">
        <div className="shortcut-manager__section-head">
          <span className="shortcut-manager__heading">Quick Launch</span>
          <button
            type="button"
            className="quick-panel__settings-btn"
            aria-expanded={adding}
            onClick={() => setAdding((prev) => !prev)}
          >
            {adding ? "Cancel" : "+ Add"}
          </button>
        </div>

        <div className="quick-panel__shortcuts" role="group" aria-label="Desktop launchers">
          {launchItems.map((item) => (
            <div key={item.id} className="shortcut-pill-wrap">
              <button
                type="button"
                className="shortcut-chip shortcut-chip--launch"
                title={item.description || item.target}
                disabled={loading}
                onClick={() => void onLaunchShortcut(item)}
              >
                <img
                  src={resolveShortcutIcon(item.action_type, item.target)}
                  alt=""
                  draggable={false}
                  className="shortcut-chip__icon"
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </button>
              {!item.builtin && (
                <button
                  type="button"
                  className="shortcut-pill__remove"
                  aria-label={`Remove ${item.label}`}
                  title={`Remove ${item.label}`}
                  onClick={() => void onDeleteShortcut(item.id)}
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {adding && (
        <form className="shortcut-add-form" onSubmit={handleSave}>
          <div className="quick-panel__shortcuts" role="group" aria-label="Shortcut type">
            {(
              [
                ["preset", "App Preset"],
                ["url", "Website URL"],
                ["folder", "Folder"],
                ["custom_app", "Custom App"],
              ] as const
            ).map(([id, text]) => (
              <button
                key={id}
                type="button"
                className={`shortcut-chip${kind === id ? " shortcut-chip--selected" : ""}`}
                aria-pressed={kind === id}
                onClick={() => handleKindChange(id)}
              >
                {text}
              </button>
            ))}
          </div>

          {kind === "preset" ? (
            <div className="quick-panel__shortcuts" role="group" aria-label="Built-in app presets">
              {APP_PRESETS.map((preset) => (
                <button
                  key={preset.target}
                  type="button"
                  className={`shortcut-chip shortcut-chip--launch${target === preset.target ? " shortcut-chip--selected" : ""}`}
                  aria-pressed={target === preset.target}
                  onClick={() => {
                    setTarget(preset.target);
                    setLabel(preset.label);
                  }}
                >
                  <img
                    src={resolveShortcutIcon("app", preset.target)}
                    alt=""
                    draggable={false}
                    className="shortcut-chip__icon"
                    aria-hidden="true"
                  />
                  <span>{preset.label}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="shortcut-add-form__target-row">
              <input
                type="text"
                className="shortcut-add-form__input"
                aria-label={
                  kind === "url"
                    ? "Website URL"
                    : kind === "folder"
                      ? "Folder path"
                      : "Application path"
                }
                placeholder={
                  kind === "url"
                    ? "https://example.com"
                    : kind === "folder"
                      ? "C:\\Users\\..."
                      : "C:\\Program Files\\...\\app.exe"
                }
                value={target}
                onChange={(e) => setTarget(e.target.value)}
              />
              {kind !== "url" && window.electronAPI && (
                <button
                  type="button"
                  className="quick-panel__settings-btn"
                  onClick={() => void handleBrowse()}
                >
                  Browse
                </button>
              )}
            </div>
          )}

          <div className="shortcut-add-form__save-row">
            <input
              type="text"
              maxLength={48}
              className="shortcut-add-form__input"
              aria-label="Shortcut label"
              placeholder="Shortcut name"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
            <button
              type="submit"
              className="quick-panel__submit"
              disabled={saving || !label.trim() || !target.trim()}
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>

          {formError && (
            <p className="quick-panel__error" role="alert">
              {formError}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
