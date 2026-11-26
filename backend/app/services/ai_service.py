import ast
import asyncio
from datetime import datetime
import json
import operator
from pathlib import Path
import re
import socket
import uuid

import httpx

from app.core.config import Settings
from app.schemas.ai import (
    AIConfigResponse,
    AIConfigUpdateRequest,
    AIProviderType,
    ChatMessage,
    PromptRequest,
    PromptResponse,
    ShortcutCreateRequest,
    ShortcutItem,
)

DATA_DIR = Path(__file__).resolve().parents[2] / "data"
SHORTCUTS_FILE = DATA_DIR / "shortcuts.json"
AI_CONFIG_FILE = DATA_DIR / "ai_config.json"

SYSTEM_PROMPT = (
    "You are a concise, helpful desktop AI assistant embedded in a floating shortcut widget. "
    "Give direct, clear, accurate answers. Keep formatting clean and brief unless asked for detail."
)

DEFAULT_MODELS: dict[str, str] = {
    "openai": "gpt-4o-mini",
    "gemini": "gemini-2.5-flash",
    "ollama": "llama3.2",
    "builtin": "local-assistant",
}

DEFAULT_SHORTCUTS: list[ShortcutItem] = [
    ShortcutItem(
        id="file_explorer",
        label="File Explorer",
        hotkey="Win+E",
        description="Open Windows File Explorer",
        action_type="app",
        target="file_explorer",
        builtin=True,
    ),
    ShortcutItem(
        id="chrome",
        label="Chrome Browser",
        hotkey="",
        description="Open Google Chrome browser",
        action_type="app",
        target="chrome",
        builtin=True,
    ),
]

_SAFE_BIN_OPS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.FloorDiv: operator.floordiv,
    ast.Mod: operator.mod,
    ast.Pow: operator.pow,
}

_SAFE_UNARY_OPS = {
    ast.UAdd: operator.pos,
    ast.USub: operator.neg,
}


def _slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return slug[:24] or "shortcut"


def _eval_math_node(node: ast.AST) -> float:
    if isinstance(node, ast.Expression):
        return _eval_math_node(node.body)
    if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
        return float(node.value)
    if isinstance(node, ast.BinOp) and type(node.op) in _SAFE_BIN_OPS:
        left = _eval_math_node(node.left)
        right = _eval_math_node(node.right)
        if isinstance(node.op, ast.Pow) and abs(right) > 100:
            raise ValueError("Exponent too large")
        return float(_SAFE_BIN_OPS[type(node.op)](left, right))
    if isinstance(node, ast.UnaryOp) and type(node.op) in _SAFE_UNARY_OPS:
        return float(_SAFE_UNARY_OPS[type(node.op)](_eval_math_node(node.operand)))
    raise ValueError("Unsupported expression")


def _try_solve_math(prompt: str) -> str | None:
    cleaned = prompt.strip().rstrip("?= ")
    cleaned = re.sub(
        r"^(what is|calculate|compute|solve|eval)\s+",
        "",
        cleaned,
        flags=re.IGNORECASE,
    )
    if not cleaned or not re.fullmatch(r"[0-9+\-*/().%\s^]+", cleaned):
        return None
    expr = cleaned.replace("^", "**")
    try:
        tree = ast.parse(expr, mode="eval")
        value = _eval_math_node(tree)
    except (SyntaxError, ValueError, ZeroDivisionError):
        return None
    if value.is_integer():
        return f"{cleaned} = {int(value)}"
    return f"{cleaned} = {value:.6g}"


class AIServiceError(RuntimeError):
    """Raised when an external AI provider call fails."""


class OfflineError(AIServiceError):
    """Raised when internet connectivity is required but unavailable."""


def _probe_internet_sync() -> bool:
    for host, port in (("1.1.1.1", 443), ("8.8.8.8", 53)):
        try:
            with socket.create_connection((host, port), timeout=1.5):
                return True
        except OSError:
            continue
    return False


async def check_internet() -> bool:
    """Return True if outbound internet connectivity is available."""
    return await asyncio.to_thread(_probe_internet_sync)


class AIService:
    """Handles shortcut registry, AI provider configuration, and prompt answering."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    def _load_custom_shortcuts(self) -> list[ShortcutItem]:
        if not SHORTCUTS_FILE.exists():
            return []
        try:
            raw = json.loads(SHORTCUTS_FILE.read_text(encoding="utf-8"))
            if not isinstance(raw, list):
                return []
            return [ShortcutItem(**item) for item in raw]
        except (OSError, ValueError, TypeError):
            return []

    def _save_custom_shortcuts(self, items: list[ShortcutItem]) -> None:
        SHORTCUTS_FILE.parent.mkdir(parents=True, exist_ok=True)
        payload = [item.model_dump() for item in items]
        SHORTCUTS_FILE.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    def list_shortcuts(self) -> list[ShortcutItem]:
        """Return built-in shortcuts followed by saved custom shortcuts."""
        return [*DEFAULT_SHORTCUTS, *self._load_custom_shortcuts()]

    def create_shortcut(self, payload: ShortcutCreateRequest) -> ShortcutItem:
        """Create and persist a custom shortcut."""
        custom = self._load_custom_shortcuts()
        item = ShortcutItem(
            id=f"{_slugify(payload.label)}-{uuid.uuid4().hex[:6]}",
            label=payload.label.strip(),
            hotkey=payload.hotkey.strip(),
            description=payload.description.strip()
            or f"Launch {payload.label.strip()}",
            action_type=payload.action_type,
            target=payload.target.strip(),
            builtin=False,
        )
        custom.append(item)
        self._save_custom_shortcuts(custom)
        return item

    def delete_shortcut(self, shortcut_id: str) -> bool:
        """Delete a custom shortcut by id. Returns True if removed."""
        custom = self._load_custom_shortcuts()
        remaining = [item for item in custom if item.id != shortcut_id]
        if len(remaining) == len(custom):
            return False
        self._save_custom_shortcuts(remaining)
        return True

    def _load_saved_ai_config(self) -> dict[str, str]:
        if not AI_CONFIG_FILE.exists():
            return {}
        try:
            raw = json.loads(AI_CONFIG_FILE.read_text(encoding="utf-8"))
            if isinstance(raw, dict):
                return {str(k): str(v) for k, v in raw.items() if v is not None}
        except (OSError, ValueError, TypeError):
            pass
        return {}

    def _resolve_runtime_ai(self) -> tuple[AIProviderType, str, str, str, str]:
        """Return (configured_provider, active_provider, model, base_url, api_key)."""
        saved = self._load_saved_ai_config()
        raw_provider = (
            saved.get("provider") or self._settings.ai_provider or "auto"
        ).lower()
        configured_provider: AIProviderType = (
            raw_provider
            if raw_provider in ("auto", "openai", "gemini", "ollama", "builtin")
            else "auto"
        )  # type: ignore[assignment]

        saved_key = saved.get("api_key", "").strip()
        openai_key = (
            saved_key
            if configured_provider == "openai" and saved_key
            else self._settings.openai_api_key
            or (
                self._settings.ai_api_key
                if configured_provider in ("auto", "openai")
                else ""
            )
        ).strip()
        gemini_key = (
            saved_key
            if configured_provider == "gemini" and saved_key
            else self._settings.gemini_api_key
            or (self._settings.ai_api_key if configured_provider == "gemini" else "")
        ).strip()

        if configured_provider == "auto":
            if openai_key and (saved_key or openai_key.startswith("sk-")):
                active = "openai"
                api_key = openai_key
            elif gemini_key:
                active = "gemini"
                api_key = gemini_key
            else:
                active = "builtin"
                api_key = ""
        elif configured_provider == "openai":
            active = "openai"
            api_key = openai_key or saved_key
        elif configured_provider == "gemini":
            active = "gemini"
            api_key = gemini_key or saved_key
        elif configured_provider == "ollama":
            active = "ollama"
            api_key = ""
        else:
            active = "builtin"
            api_key = ""

        model = (
            saved.get("model")
            or self._settings.ai_model
            or DEFAULT_MODELS.get(active, "")
        ).strip()
        base_url = (saved.get("base_url") or self._settings.ai_base_url or "").strip()

        return configured_provider, active, model, base_url, api_key

    async def get_ai_config(self) -> AIConfigResponse:
        """Return non-sensitive AI configuration metadata."""
        configured, active, model, base_url, api_key = self._resolve_runtime_ai()
        online = await check_internet()
        return AIConfigResponse(
            provider=configured,
            active_provider=active,
            model=model,
            base_url=base_url,
            has_api_key=bool(api_key),
            online=online,
        )

    async def update_ai_config(
        self, payload: AIConfigUpdateRequest
    ) -> AIConfigResponse:
        """Persist updated AI provider, model, base URL, and optional API key."""
        saved = self._load_saved_ai_config()
        saved["provider"] = payload.provider
        saved["model"] = payload.model.strip()
        saved["base_url"] = payload.base_url.strip()
        if payload.api_key is not None:
            cleaned_key = payload.api_key.strip()
            if cleaned_key:
                saved["api_key"] = cleaned_key
            else:
                saved.pop("api_key", None)

        DATA_DIR.mkdir(parents=True, exist_ok=True)
        AI_CONFIG_FILE.write_text(json.dumps(saved, indent=2), encoding="utf-8")
        return await self.get_ai_config()

    async def _call_openai(
        self,
        prompt: str,
        history: list[ChatMessage],
        model: str,
        base_url: str,
        api_key: str,
    ) -> str:
        if not api_key:
            raise AIServiceError("OpenAI API key is missing. Set it in AI Setup.")

        endpoint = (base_url or "https://api.openai.com/v1").rstrip("/")
        messages = [
            {"role": "system", "content": SYSTEM_PROMPT},
            *[{"role": m.role, "content": m.content} for m in history],
            {"role": "user", "content": prompt},
        ]

        async with httpx.AsyncClient(timeout=35.0) as client:
            response = await client.post(
                f"{endpoint}/chat/completions",
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json={"model": model or "gpt-4o-mini", "messages": messages},
            )

        if response.status_code >= 400:
            detail = self._extract_error_message(response)
            raise AIServiceError(f"OpenAI error ({response.status_code}): {detail}")

        data = response.json()
        choices = data.get("choices") or []
        if not choices:
            raise AIServiceError("OpenAI returned an empty response.")
        content = (choices[0].get("message") or {}).get("content", "").strip()
        if not content:
            raise AIServiceError("OpenAI returned blank text.")
        return content

    async def _call_gemini(
        self,
        prompt: str,
        history: list[ChatMessage],
        model: str,
        api_key: str,
    ) -> str:
        if not api_key:
            raise AIServiceError("Gemini API key is missing. Set it in AI Setup.")

        model_name = model or "gemini-2.5-flash"
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{model_name}:generateContent"
        )
        contents = [
            {
                "role": "model" if m.role == "assistant" else "user",
                "parts": [{"text": m.content}],
            }
            for m in history
        ]
        contents.append({"role": "user", "parts": [{"text": prompt}]})

        async with httpx.AsyncClient(timeout=35.0) as client:
            response = await client.post(
                url,
                headers={
                    "x-goog-api-key": api_key,
                    "Content-Type": "application/json",
                },
                json={
                    "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
                    "contents": contents,
                },
            )

        if response.status_code >= 400:
            detail = self._extract_error_message(response)
            raise AIServiceError(f"Gemini error ({response.status_code}): {detail}")

        data = response.json()
        candidates = data.get("candidates") or []
        if not candidates:
            raise AIServiceError("Gemini returned no answer candidates.")
        parts = ((candidates[0].get("content") or {}).get("parts")) or []
        text = "".join(part.get("text", "") for part in parts).strip()
        if not text:
            raise AIServiceError("Gemini returned blank text.")
        return text

    async def _call_ollama(
        self,
        prompt: str,
        history: list[ChatMessage],
        model: str,
        base_url: str,
    ) -> str:
        endpoint = (base_url or "http://127.0.0.1:11434").rstrip("/")
        messages = [
            {"role": "system", "content": SYSTEM_PROMPT},
            *[{"role": m.role, "content": m.content} for m in history],
            {"role": "user", "content": prompt},
        ]
        try:
            async with httpx.AsyncClient(timeout=45.0) as client:
                response = await client.post(
                    f"{endpoint}/api/chat",
                    json={
                        "model": model or "llama3.2",
                        "messages": messages,
                        "stream": False,
                    },
                )
        except httpx.HTTPError as exc:
            raise AIServiceError(f"Could not reach Ollama at {endpoint}: {exc}") from exc

        if response.status_code >= 400:
            detail = self._extract_error_message(response)
            raise AIServiceError(f"Ollama error ({response.status_code}): {detail}")

        data = response.json()
        content = ((data.get("message") or {}).get("content") or "").strip()
        if not content:
            raise AIServiceError("Ollama returned blank text.")
        return content

    @staticmethod
    def _extract_error_message(response: httpx.Response) -> str:
        try:
            payload = response.json()
            if isinstance(payload, dict):
                err = payload.get("error")
                if isinstance(err, dict) and err.get("message"):
                    return str(err["message"])
                if err:
                    return str(err)
                if payload.get("detail"):
                    return str(payload["detail"])
        except ValueError:
            pass
        return response.text[:180] or "Upstream request failed"

    def _builtin_reply(self, prompt: str) -> str:
        lower = prompt.strip().lower()
        math_answer = _try_solve_math(prompt)
        if math_answer:
            return math_answer

        if any(k in lower for k in ("what time", "current time", "time is it")):
            return f"Local time: {datetime.now().strftime('%I:%M %p, %A %b %d, %Y')}"

        if any(k in lower for k in ("what date", "today's date", "what day")):
            return f"Today is {datetime.now().strftime('%A, %B %d, %Y')}."

        if lower.startswith(("hi", "hello", "hey")):
            return (
                "Hello! I'm your floating desktop assistant. Ask me quick math or time/date questions, "
                "or click 'AI Setup' above to connect OpenAI, Gemini, or local Ollama for full AI answers."
            )

        if any(k in lower for k in ("help", "shortcut", "how to use")):
            return (
                "Click the floating pendant to open the circle menu: "
                "Customize (shape/color/size), Settings (position/thread/hotkey), "
                "Shortcuts (launch apps/URLs/folders), or Ask AI. "
                "Open 'AI Setup' above to connect OpenAI, Gemini, or local Ollama."
            )

        return (
            "Built-in mode handles quick math (e.g. 24 * 365) and time/date queries. "
            "For full generative AI answers, click 'AI Setup' above to enter your OpenAI or Gemini API key, "
            "or select Ollama for local models."
        )

    async def run_prompt(self, payload: PromptRequest) -> PromptResponse:
        """Generate an AI answer using the active provider or local fallback."""
        configured, active, model, base_url, api_key = self._resolve_runtime_ai()

        requires_internet = configured == "auto" or active in ("openai", "gemini")
        if requires_internet and not await check_internet():
            raise OfflineError("Connect to internet")

        try:
            if active == "openai":
                reply = await self._call_openai(
                    payload.prompt, payload.history, model, base_url, api_key
                )
            elif active == "gemini":
                reply = await self._call_gemini(
                    payload.prompt, payload.history, model, api_key
                )
            elif active == "ollama":
                reply = await self._call_ollama(
                    payload.prompt, payload.history, model, base_url
                )
            else:
                reply = self._builtin_reply(payload.prompt)
        except AIServiceError:
            if configured == "auto":
                active = "builtin"
                model = DEFAULT_MODELS["builtin"]
                reply = self._builtin_reply(payload.prompt)
            else:
                raise

        return PromptResponse(
            reply=reply,
            shortcut_id=payload.shortcut_id,
            provider=active,
            model=model,
        )
