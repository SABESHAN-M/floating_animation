from fastapi import APIRouter, Depends, HTTPException, status

from app.core.config import Settings, get_settings
from app.schemas.ai import (
    AIConfigResponse,
    AIConfigUpdateRequest,
    PromptRequest,
    PromptResponse,
    ShortcutCreateRequest,
    ShortcutItem,
)
from app.services.ai_service import AIService, AIServiceError, OfflineError

router = APIRouter(prefix="/ai", tags=["ai"])


def get_ai_service(settings: Settings = Depends(get_settings)) -> AIService:
    """Provide an AIService instance bound to current settings."""
    return AIService(settings)


@router.get("/shortcuts", response_model=list[ShortcutItem])
def list_shortcuts(
    service: AIService = Depends(get_ai_service),
) -> list[ShortcutItem]:
    """List available AI and desktop shortcuts."""
    return service.list_shortcuts()


@router.post(
    "/shortcuts",
    response_model=ShortcutItem,
    status_code=status.HTTP_201_CREATED,
)
def create_shortcut(
    payload: ShortcutCreateRequest,
    service: AIService = Depends(get_ai_service),
) -> ShortcutItem:
    """Create and persist a new custom desktop or AI shortcut."""
    return service.create_shortcut(payload)


@router.delete(
    "/shortcuts/{shortcut_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_shortcut(
    shortcut_id: str,
    service: AIService = Depends(get_ai_service),
) -> None:
    """Delete a custom shortcut by id."""
    if not service.delete_shortcut(shortcut_id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Custom shortcut not found",
        )


@router.get("/config", response_model=AIConfigResponse)
async def get_ai_config(
    service: AIService = Depends(get_ai_service),
) -> AIConfigResponse:
    """Return active AI provider status without secret keys."""
    return await service.get_ai_config()


@router.post("/config", response_model=AIConfigResponse)
async def update_ai_config(
    payload: AIConfigUpdateRequest,
    service: AIService = Depends(get_ai_service),
) -> AIConfigResponse:
    """Update and persist AI provider settings."""
    return await service.update_ai_config(payload)


@router.post("/prompt", response_model=PromptResponse)
async def execute_prompt(
    payload: PromptRequest,
    service: AIService = Depends(get_ai_service),
) -> PromptResponse:
    """Execute an AI prompt using the configured AI provider."""
    try:
        return await service.run_prompt(payload)
    except OfflineError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except AIServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc
