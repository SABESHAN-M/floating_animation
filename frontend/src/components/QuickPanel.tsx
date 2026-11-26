import {
  AIConfig,
  AIConfigUpdateInput,
  ChatMessage,
  ShortcutCreateInput,
  ShortcutItem,
} from "../services/aiClient";
import { BallSettings, formatHotkeyLabel } from "../types/ballSettings";
import { AskAIPanel } from "./AskAIPanel";
import { BallSettingsPanel } from "./BallSettingsPanel";
import { PanelMode } from "./CircleMenu";
import { ShortcutManager } from "./ShortcutManager";
import "./QuickPanel.css";

interface QuickPanelProps {
  mode: PanelMode;
  shortcuts: ShortcutItem[];
  loading: boolean;
  reply: string | null;
  error: string | null;
  chatMessages: ChatMessage[];
  aiConfig: AIConfig | null;
  ballSettings: BallSettings;
  onUpdateBallSettings: (patch: Partial<BallSettings>) => void;
  onResetBallSettings: () => void;
  onLaunchShortcut: (item: ShortcutItem) => Promise<void>;
  onCreateShortcut: (payload: ShortcutCreateInput) => Promise<void>;
  onDeleteShortcut: (id: string) => Promise<void>;
  onSendMessage: (prompt: string) => Promise<void>;
  onClearChat: () => void;
  onUpdateAIConfig: (payload: AIConfigUpdateInput) => Promise<void>;
  onClose: () => void;
}

const PANEL_TITLES: Record<PanelMode, string> = {
  customize: "Customize Ball",
  settings: "Thread & Bounce",
  shortcuts: "Shortcuts & Apps",
  prompt: "Ask AI",
};

export function QuickPanel({
  mode,
  shortcuts,
  loading,
  reply,
  error,
  chatMessages,
  aiConfig,
  ballSettings,
  onUpdateBallSettings,
  onResetBallSettings,
  onLaunchShortcut,
  onCreateShortcut,
  onDeleteShortcut,
  onSendMessage,
  onClearChat,
  onUpdateAIConfig,
  onClose,
}: QuickPanelProps) {
  // Keep consistent 14px breathing room below the bottom circle menu node across all ball sizes.
  const panelOffsetTop = 58;

  return (
    <section
      className={`quick-panel quick-panel--${ballSettings.dockPosition} interactive-hit`}
      style={{ marginTop: `${panelOffsetTop}px` }}
      aria-label={PANEL_TITLES[mode]}
    >
      <header className="quick-panel__header">
        <h1 className="quick-panel__title">{PANEL_TITLES[mode]}</h1>
        <div className="quick-panel__header-actions">
          <span className="quick-panel__hotkey">
            {formatHotkeyLabel(ballSettings.hotkey)}
          </span>
          <button
            type="button"
            className="quick-panel__settings-btn"
            aria-label="Close panel"
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </header>

      {(mode === "customize" || mode === "settings") && (
        <BallSettingsPanel
          section={mode === "customize" ? "appearance" : "physics"}
          settings={ballSettings}
          onUpdate={onUpdateBallSettings}
          onReset={onResetBallSettings}
        />
      )}

      {mode === "shortcuts" && (
        <>
          <ShortcutManager
            shortcuts={shortcuts}
            loading={loading}
            onLaunchShortcut={onLaunchShortcut}
            onCreateShortcut={onCreateShortcut}
            onDeleteShortcut={onDeleteShortcut}
          />
          {error && (
            <p className="quick-panel__error" role="alert">
              {error}
            </p>
          )}
          {reply && (
            <p className="quick-panel__reply" aria-live="polite">
              {reply}
            </p>
          )}
        </>
      )}

      {mode === "prompt" && (
        <AskAIPanel
          messages={chatMessages}
          loading={loading}
          error={error}
          aiConfig={aiConfig}
          onSendMessage={onSendMessage}
          onClearChat={onClearChat}
          onUpdateAIConfig={onUpdateAIConfig}
        />
      )}
    </section>
  );
}
