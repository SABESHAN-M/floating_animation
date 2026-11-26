import { useCallback, useEffect, useRef, useState } from "react";
import { PanelMode } from "./components/CircleMenu";
import { FloatingOrb } from "./components/FloatingOrb";
import { QuickPanel } from "./components/QuickPanel";
import { useBallSettings } from "./hooks/useBallSettings";
import {
  AIConfig,
  AIConfigUpdateInput,
  ChatMessage,
  createShortcut,
  deleteShortcut,
  fetchAIConfig,
  fetchShortcuts,
  sendPrompt,
  ShortcutCreateInput,
  ShortcutItem,
  updateAIConfig,
} from "./services/aiClient";

export function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activePanel, setActivePanel] = useState<PanelMode | null>(null);
  const [shortcuts, setShortcuts] = useState<ShortcutItem[]>([]);
  const [aiConfig, setAiConfig] = useState<AIConfig | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [reply, setReply] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { settings, updateSettings, resetSettings } = useBallSettings();

  const draggingRef = useRef(false);
  const lastIgnoreRef = useRef<boolean | null>(null);

  const updateHitPassthrough = useCallback((ignore: boolean) => {
    if (lastIgnoreRef.current === ignore) return;
    lastIgnoreRef.current = ignore;
    window.electronAPI?.setIgnoreMouseEvents(ignore);
  }, []);

  const toggleMenu = useCallback(() => {
    setMenuOpen((prev) => {
      const next = !prev;
      if (!next) {
        setActivePanel(null);
      }
      return next;
    });
  }, []);

  const handleSelectPanel = useCallback((mode: PanelMode) => {
    setError(null);
    setReply(null);
    setActivePanel((prev) => (prev === mode ? null : mode));
  }, []);

  useEffect(() => {
    const handleMouseMove = (event: MouseEvent) => {
      if (draggingRef.current) {
        updateHitPassthrough(false);
        return;
      }
      const target = event.target;
      const overInteractive =
        target instanceof Element && Boolean(target.closest(".interactive-hit"));
      updateHitPassthrough(!overInteractive);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (activePanel) {
        setActivePanel(null);
      } else if (menuOpen) {
        setMenuOpen(false);
      }
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activePanel, menuOpen, updateHitPassthrough]);

  useEffect(() => {
    const unsubscribe = window.electronAPI?.onShortcutToggle(() => {
      toggleMenu();
    });
    return () => {
      unsubscribe?.();
    };
  }, [toggleMenu]);

  useEffect(() => {
    let active = true;
    fetchShortcuts()
      .then((items) => {
        if (active) setShortcuts(items);
      })
      .catch(() => {
        if (active) {
          setShortcuts([]);
        }
      });

    fetchAIConfig()
      .then((cfg) => {
        if (active) setAiConfig(cfg);
      })
      .catch(() => {
        if (active) setAiConfig(null);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleDragStateChange = useCallback(
    (dragging: boolean) => {
      draggingRef.current = dragging;
      if (dragging) {
        updateHitPassthrough(false);
      }
    },
    [updateHitPassthrough]
  );

  const handleLaunchShortcut = async (item: ShortcutItem) => {
    setError(null);
    try {
      if (window.electronAPI) {
        await window.electronAPI.launchShortcut(item.action_type, item.target);
        setReply(`Launched ${item.label}`);
      } else if (item.action_type === "url") {
        window.open(item.target, "_blank", "noopener,noreferrer");
        setReply(`Opened ${item.label}`);
      } else {
        setError("Desktop app launcher requires the Electron window.");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : `Failed to launch ${item.label}`
      );
    }
  };

  const handleCreateShortcut = async (payload: ShortcutCreateInput) => {
    const created = await createShortcut(payload);
    setShortcuts((prev) => [...prev, created]);
    setReply(`Added shortcut: ${created.label}`);
  };

  const handleDeleteShortcut = async (id: string) => {
    setError(null);
    try {
      await deleteShortcut(id);
      setShortcuts((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not remove shortcut"
      );
    }
  };

  const handleSendMessage = async (prompt: string) => {
    if (!navigator.onLine) {
      setError("Connect to internet");
      return;
    }
    const historySnapshot = chatMessages;
    setChatMessages((prev) => [...prev, { role: "user", content: prompt }]);
    setLoading(true);
    setError(null);
    try {
      const result = await sendPrompt(prompt, historySnapshot);
      setChatMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: result.reply,
          provider: result.provider,
          model: result.model,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI backend unavailable");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateAIConfig = async (payload: AIConfigUpdateInput) => {
    setError(null);
    const updated = await updateAIConfig(payload);
    setAiConfig(updated);
  };

  return (
    <main className={`app-shell app-shell--${settings.dockPosition}`}>
      <FloatingOrb
        menuOpen={menuOpen}
        activePanel={activePanel}
        settings={settings}
        onToggleMenu={toggleMenu}
        onSelectPanel={handleSelectPanel}
        onDragStateChange={handleDragStateChange}
      />
      {menuOpen && activePanel && (
        <QuickPanel
          mode={activePanel}
          shortcuts={shortcuts}
          loading={loading}
          reply={reply}
          error={error}
          chatMessages={chatMessages}
          aiConfig={aiConfig}
          ballSettings={settings}
          onUpdateBallSettings={updateSettings}
          onResetBallSettings={resetSettings}
          onLaunchShortcut={handleLaunchShortcut}
          onCreateShortcut={handleCreateShortcut}
          onDeleteShortcut={handleDeleteShortcut}
          onSendMessage={handleSendMessage}
          onClearChat={() => {
            setChatMessages([]);
            setError(null);
          }}
          onUpdateAIConfig={handleUpdateAIConfig}
          onClose={() => setActivePanel(null)}
        />
      )}
    </main>
  );
}

export default App;
