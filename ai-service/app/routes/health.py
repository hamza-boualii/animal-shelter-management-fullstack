from fastapi import APIRouter, Request

from app.ollama_client import OllamaError
from app.schemas import HealthResponse

router = APIRouter()


@router.get("/health", response_model=HealthResponse)
async def health(request: Request) -> HealthResponse:
    settings = request.app.state.settings
    client = request.app.state.ollama_client
    try:
        await client.check_health()
        return HealthResponse(
            status="ok",
            service="up",
            ollama="up",
            model=settings.ollama_model,
        )
    except OllamaError as exc:
        return HealthResponse(
            status="degraded",
            service="up",
            ollama="down",
            model=settings.ollama_model,
            detail=exc.detail,
        )
