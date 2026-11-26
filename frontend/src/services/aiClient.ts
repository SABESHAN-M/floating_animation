export type ShortcutActionType = "ai_prompt" | "app" | "url" | "folder";
export type AIProviderType = "auto" | "openai" | "gemini" | "ollama" | "builtin";

export interface ShortcutItem {
  id: string;
  label: string;
  hotkey: string;
  description: string;
  action_type: ShortcutActionType;
  target: string;
  builtin: boolean;
}

export interface ShortcutCreateInput {
  label: string;
  action_type: ShortcutActionType;
  target: string;
  description?: string;
  hotkey?: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  provider?: string;
  model?: string;
}

export interface PromptResponse {
  reply: string;
  shortcut_id: string | null;
  provider: string;
  model: string;
}

export interface AIConfig {
  provider: AIProviderType;
  active_provider: string;
  model: string;
  base_url: string;
  has_api_key: boolean;
  online: boolean;
}

export interface AIConfigUpdateInput {
  provider: AIProviderType;
  model?: string;
  base_url?: string;
  api_key?: string;
}

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? "http://127.0.0.1:8000/api";

async function extractErrorMessage(
  response: Response,
  fallback: string
): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: string };
    if (body?.detail) return body.detail;
  } catch {
    // Ignore non-JSON error bodies.
  }
  return `${fallback} (${response.status})`;
}

export async function fetchShortcuts(): Promise<ShortcutItem[]> {
  const response = await fetch(`${API_BASE_URL}/ai/shortcuts`);
  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, "Failed to load shortcuts"));
  }
  return (await response.json()) as ShortcutItem[];
}

export async function createShortcut(
  payload: ShortcutCreateInput
): Promise<ShortcutItem> {
  const response = await fetch(`${API_BASE_URL}/ai/shortcuts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, "Failed to create shortcut"));
  }
  return (await response.json()) as ShortcutItem;
}

export async function deleteShortcut(shortcutId: string): Promise<void> {
  const response = await fetch(
    `${API_BASE_URL}/ai/shortcuts/${encodeURIComponent(shortcutId)}`,
    { method: "DELETE" }
  );
  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, "Failed to remove shortcut"));
  }
}

export async function fetchAIConfig(): Promise<AIConfig> {
  const response = await fetch(`${API_BASE_URL}/ai/config`);
  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, "Failed to load AI config"));
  }
  return (await response.json()) as AIConfig;
}

export async function updateAIConfig(
  payload: AIConfigUpdateInput
): Promise<AIConfig> {
  const response = await fetch(`${API_BASE_URL}/ai/config`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, "Failed to update AI config"));
  }
  return (await response.json()) as AIConfig;
}

export async function sendPrompt(
  prompt: string,
  history: ChatMessage[] = []
): Promise<PromptResponse> {
  const response = await fetch(`${API_BASE_URL}/ai/prompt`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      prompt,
      history: history.slice(-12).map((m) => ({
        role: m.role,
        content: m.content,
      })),
    }),
  });
  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, "AI request failed"));
  }
  return (await response.json()) as PromptResponse;
}
