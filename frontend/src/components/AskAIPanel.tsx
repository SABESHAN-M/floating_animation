import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from "react";
import {
  AIConfig,
  AIConfigUpdateInput,
  AIProviderType,
  ChatMessage,
} from "../services/aiClient";

interface AskAIPanelProps {
  messages: ChatMessage[];
  loading: boolean;
  error: string | null;
  aiConfig: AIConfig | null;
  onSendMessage: (prompt: string) => Promise<void>;
  onClearChat: () => void;
  onUpdateAIConfig: (payload: AIConfigUpdateInput) => Promise<void>;
}

const PROVIDER_OPTIONS: Array<{ id: AIProviderType; label: string }> = [
  { id: "auto", label: "Auto" },
  { id: "openai", label: "OpenAI" },
  { id: "gemini", label: "Gemini" },
  { id: "ollama", label: "Ollama" },
  { id: "builtin", label: "Built-in" },
];

const QUICK_PROMPTS = [
  "Give me 3 focus tips",
  "Explain async/await simply",
  "24 * 365",
];

export function AskAIPanel({
  messages,
  loading,
  error,
  aiConfig,
  onSendMessage,
  onClearChat,
  onUpdateAIConfig,
}: AskAIPanelProps) {
  const [prompt, setPrompt] = useState("");
  const [showSetup, setShowSetup] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [browserOnline, setBrowserOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  const [provider, setProvider] = useState<AIProviderType>(
    aiConfig?.provider ?? "auto"
  );
  const [model, setModel] = useState(aiConfig?.model ?? "");
  const [baseUrl, setBaseUrl] = useState(aiConfig?.base_url ?? "");
  const [apiKey, setApiKey] = useState("");
  const [savingConfig, setSavingConfig] = useState(false);

  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const threadRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const handleOnline = () => setBrowserOnline(true);
    const handleOffline = () => setBrowserOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!aiConfig) return;
    setProvider(aiConfig.provider);
    setModel(aiConfig.model);
    setBaseUrl(aiConfig.base_url);
  }, [aiConfig]);

  useEffect(() => {
    const el = threadRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, loading]);

  const submitCurrentPrompt = async () => {
    const trimmed = prompt.trim();
    if (!trimmed || loading) return;
    setPrompt("");
    await onSendMessage(trimmed);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    await submitCurrentPrompt();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void submitCurrentPrompt();
    }
  };

  const handleCopy = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIndex(idx);
      window.setTimeout(() => {
        setCopiedIndex((curr) => (curr === idx ? null : curr));
      }, 1500);
    } catch {
      // Ignore clipboard permission denials.
    }
  };

  const handleSaveConfig = async (event: FormEvent) => {
    event.preventDefault();
    if (savingConfig) return;
    setSavingConfig(true);
    try {
      await onUpdateAIConfig({
        provider,
        model: model.trim(),
        base_url: baseUrl.trim(),
        ...(apiKey.trim() ? { api_key: apiKey.trim() } : {}),
      });
      setApiKey("");
      setShowSetup(false);
    } finally {
      setSavingConfig(false);
    }
  };

  const isOnline = browserOnline && (aiConfig?.online ?? true);
  const activeBadge = !isOnline
    ? "Offline · Connect to internet"
    : aiConfig
      ? `Online · ${aiConfig.active_provider}${aiConfig.model ? ` · ${aiConfig.model}` : ""}`
      : "connecting...";

  return (
    <div className="ask-ai">
      <div className="ask-ai__toolbar">
        <span
          className={`ask-ai__provider-badge${!isOnline ? " ask-ai__provider-badge--offline" : ""}`}
          title="Active AI status"
        >
          {activeBadge}
        </span>
        <div className="ask-ai__toolbar-actions">
          {messages.length > 0 && (
            <button
              type="button"
              className="quick-panel__settings-btn"
              onClick={onClearChat}
            >
              Clear
            </button>
          )}
          <button
            type="button"
            className={`quick-panel__settings-btn${showSetup ? " quick-panel__settings-btn--active" : ""}`}
            aria-expanded={showSetup}
            onClick={() => setShowSetup((prev) => !prev)}
          >
            AI Setup
          </button>
        </div>
      </div>

      {showSetup && (
        <form className="shortcut-add-form" onSubmit={handleSaveConfig}>
          <div className="quick-panel__shortcuts" role="group" aria-label="AI provider">
            {PROVIDER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`shortcut-chip${provider === opt.id ? " shortcut-chip--selected" : ""}`}
                aria-pressed={provider === opt.id}
                onClick={() => setProvider(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            className="shortcut-add-form__input"
            aria-label="Model name"
            placeholder="Model (e.g. gpt-4o-mini, gemini-2.5-flash, llama3.2)"
            value={model}
            onChange={(e) => setModel(e.target.value)}
          />

          {(provider === "openai" || provider === "ollama" || provider === "auto") && (
            <input
              type="text"
              className="shortcut-add-form__input"
              aria-label="Custom base URL"
              placeholder={
                provider === "ollama"
                  ? "http://127.0.0.1:11434"
                  : "Optional Base URL (default OpenAI)"
              }
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
            />
          )}

          {(provider === "openai" || provider === "gemini" || provider === "auto") && (
            <input
              type="password"
              className="shortcut-add-form__input"
              aria-label="API key"
              placeholder={
                aiConfig?.has_api_key
                  ? "API key configured (paste to replace)"
                  : "Paste API key (or set in backend/.env)"
              }
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
          )}

          <div className="shortcut-add-form__save-row">
            <button
              type="submit"
              className="quick-panel__submit"
              disabled={savingConfig}
            >
              {savingConfig ? "Saving..." : "Save AI Setup"}
            </button>
          </div>
        </form>
      )}

      {messages.length === 0 ? (
        <div className="ask-ai__empty">
          <p className="ask-ai__empty-hint">
            Ask anything — press Enter to send, Shift+Enter for a new line.
          </p>
          <div className="quick-panel__shortcuts">
            {QUICK_PROMPTS.map((sample) => (
              <button
                key={sample}
                type="button"
                className="shortcut-chip"
                disabled={loading}
                onClick={() => void onSendMessage(sample)}
              >
                {sample}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div ref={threadRef} className="ask-ai__thread" aria-live="polite">
          {messages.map((msg, idx) => (
            <div
              key={`${idx}-${msg.role}`}
              className={`ask-ai__msg ask-ai__msg--${msg.role}`}
            >
              <p className="ask-ai__msg-text">{msg.content}</p>
              {msg.role === "assistant" && (
                <div className="ask-ai__msg-foot">
                  <span className="ask-ai__msg-meta">
                    {msg.provider}
                    {msg.model ? ` · ${msg.model}` : ""}
                  </span>
                  <button
                    type="button"
                    className="ask-ai__copy-btn"
                    onClick={() => void handleCopy(msg.content, idx)}
                  >
                    {copiedIndex === idx ? "Copied" : "Copy"}
                  </button>
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div className="ask-ai__msg ask-ai__msg--assistant">
              <p className="ask-ai__msg-text ask-ai__thinking">Thinking...</p>
            </div>
          )}
        </div>
      )}

      {!isOnline && (
        <p className="ask-ai__offline-banner" role="status">
          Connect to internet to use online AI.
        </p>
      )}

      {error && (
        <p className="quick-panel__error" role="alert">
          {error}
        </p>
      )}

      <form className="quick-panel__form" onSubmit={handleSubmit}>
        <textarea
          ref={inputRef}
          className="quick-panel__input"
          placeholder="Ask AI anything..."
          aria-label="AI prompt input"
          value={prompt}
          disabled={loading}
          onKeyDown={handleKeyDown}
          onChange={(e) => setPrompt(e.target.value)}
        />
        <button
          type="submit"
          className="quick-panel__submit"
          disabled={loading || prompt.trim().length === 0}
        >
          {loading ? "Thinking..." : "Send"}
        </button>
      </form>
    </div>
  );
}
