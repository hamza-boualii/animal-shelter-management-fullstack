from fastapi import FastAPI

from app.config import get_settings
from app.ollama_client import OllamaClient
from app.routes.chat import router as chat_router
from app.routes.health import router as health_router


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title="Rafiq AI Service", version="0.1.0")
    app.state.settings = settings
    app.state.ollama_client = OllamaClient(
        base_url=settings.ollama_url,
        default_model=settings.ollama_model,
        timeout_seconds=settings.request_timeout_seconds,
    )
    app.include_router(health_router)
    app.include_router(chat_router)
    return app


app = create_app()
