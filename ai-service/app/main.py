from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.config import Settings, get_settings
from app.errors import ServiceError
from app.ollama_client import OllamaClient
from app.retrieval_client import RetrievalClient
from app.routes.chat import router as chat_router
from app.routes.health import router as health_router
from app.security.assertion import AssertionVerifier, ReplayCache


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    app = FastAPI(title="Rafiq AI Service", version="0.1.0")
    app.state.settings = settings
    app.state.ollama_client = OllamaClient(
        base_url=settings.ollama_url,
        default_model=settings.ollama_model,
        timeout_seconds=settings.request_timeout_seconds,
    )
    app.state.retrieval_client = RetrievalClient(
        base_url=settings.java_internal_url,
        connect_timeout_seconds=settings.retrieval_connect_timeout_seconds,
        timeout_seconds=settings.retrieval_timeout_seconds,
    )
    replay_cache = ReplayCache(settings.replay_cache_max_entries)
    app.state.replay_cache = replay_cache
    app.state.assertion_verifier = AssertionVerifier(
        secret=settings.internal_jwt_secret,
        issuer=settings.assertion_issuer,
        audience=settings.assertion_audience,
        leeway_seconds=settings.assertion_leeway_seconds,
        replay_cache=replay_cache,
    )

    app.include_router(health_router)
    app.include_router(chat_router)

    @app.exception_handler(ServiceError)
    async def service_error_handler(
        request: Request, exc: ServiceError
    ) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": exc.detail, "code": exc.code},
        )

    @app.exception_handler(Exception)
    async def unexpected_error_handler(
        request: Request, exc: Exception
    ) -> JSONResponse:
        return JSONResponse(
            status_code=500,
            content={"detail": "Internal error.", "code": "internal_error"},
        )

    return app


app = create_app()
