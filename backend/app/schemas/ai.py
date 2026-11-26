from typing import Literal
from pydantic import BaseModel, Field

ActionType = Literal["ai_prompt", "app", "url", "folder"]
AIProviderType = Literal["auto", "openai", "gemini", "ollama", "builtin"]


class HealthResponse(BaseModel):
    """Health check response payload."""

    status: str = "ok"
    service: str
    environment: str


class ShortcutItem(BaseModel):
    """Metadata for a desktop or AI shortcut action."""

    id: str
    label: str
    hotkey: str = ""
    description: str = ""
    action_type: ActionType = "ai_prompt"
    target: str = ""
    builtin: bool = False


class ShortcutCreateRequest(BaseModel):
    """Payload for creating a new custom desktop or AI shortcut."""

    label: str = Field(..., min_length=1, max_length=48)
    action_type: ActionType
    target: str = Field(..., min_length=1, max_length=500)
    description: str = Field(default="", max_length=200)
    hotkey: str = Field(default="", max_length=32)


class ChatMessage(BaseModel):
    """Single turn in an Ask AI conversation."""

    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=8000)


class PromptRequest(BaseModel):
    """Request payload for running an AI prompt."""

    prompt: str = Field(..., min_length=1, max_length=4000)
    shortcut_id: str | None = None
    history: list[ChatMessage] = Field(default_factory=list, max_length=20)


class PromptResponse(BaseModel):
    """Response payload returned by the AI service."""

    reply: str
    shortcut_id: str | None = None
    provider: str
    model: str = ""


class AIConfigResponse(BaseModel):
    """Public AI provider status without exposing secret API keys."""

    provider: AIProviderType
    active_provider: str
    model: str
    base_url: str
    has_api_key: bool
    online: bool = True


class AIConfigUpdateRequest(BaseModel):
    """Payload for updating AI provider settings."""

    provider: AIProviderType
    model: str = Field(default="", max_length=120)
    base_url: str = Field(default="", max_length=300)
    api_key: str | None = Field(default=None, max_length=500)
