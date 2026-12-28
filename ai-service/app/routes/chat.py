import logging
import re

from fastapi import APIRouter, Request
from pydantic import ValidationError

from app.errors import ServiceError
from app.ollama_client import OllamaError
from app.prompts import build_system_prompt
from app.request_context import RequestIdentity, identity_from_request
from app.retrieval_client import RetrievalError
from app.schemas import ChatMessage, ChatRequest, ChatResponse
from app.security.assertion import InvalidAssertionError, ReplayCacheFullError
from app.tool_orchestrator import ToolOrchestrator

logger = logging.getLogger(__name__)

router = APIRouter()

MAX_BODY_BYTES = 64 * 1024
MAX_MESSAGES = 50
MAX_MESSAGE_CHARS = 8_000
MAX_TOTAL_CHARS = 32_000

RETRIEVAL_HEADER = "X-Rafiq-Retrieval-Token"
MAX_RETRIEVAL_TOKEN_CHARS = 4096
_RETRIEVAL_TOKEN_PATTERN = re.compile(
    r"[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+"
)


@router.post("/chat", response_model=ChatResponse)
async def chat(request: Request) -> ChatResponse:
    raw_body = await request.body()

    verifier = request.app.state.assertion_verifier
    try:
        claims = verifier.verify(
            request.headers.get("X-Rafiq-Assertion"), raw_body
        )
    except InvalidAssertionError as exc:
        logger.warning("Rejected internal service assertion")
        raise ServiceError(
            401,
            "invalid_assertion",
            "Invalid service assertion.",
        ) from exc
    except ReplayCacheFullError as exc:
        logger.warning("Internal service replay cache is full")
        raise ServiceError(
            503,
            "replay_cache_full",
            "The service cannot accept more requests right now.",
        ) from exc

    retrieval_token = _extract_retrieval_token(request)
    request.state.identity = RequestIdentity(
        personnel_id=claims.personnel_id,
        role=claims.role,
        retrieval_token=retrieval_token,
        assertion_jti=claims.jti,
    )

    if len(raw_body) > MAX_BODY_BYTES:
        raise ServiceError(422, "invalid_request", "Request body is too large.")

    try:
        payload = ChatRequest.model_validate_json(raw_body)
    except ValidationError as exc:
        raise ServiceError(422, "invalid_request", "Invalid request.") from exc

    _validate_messages(payload.messages)

    system_prompt = build_system_prompt(payload.messages[-1].content)
    ollama_messages = [{"role": "system", "content": system_prompt}]
    ollama_messages.extend(
        message.model_dump() for message in payload.messages
    )

    orchestrator = ToolOrchestrator(
        request.app.state.ollama_client,
        request.app.state.retrieval_client,
    )
    try:
        result = await orchestrator.run(
            messages=ollama_messages,
            identity=identity_from_request(request),
        )
    except ServiceError as exc:
        logger.warning(
            "Assistant request failed: code=%s status=%s",
            exc.code,
            exc.status_code,
        )
        raise
    except RetrievalError as exc:
        logger.warning(
            "Retrieval request failed: code=%s status=%s",
            exc.code,
            exc.status_code,
        )
        raise ServiceError(exc.status_code, exc.code, exc.detail) from exc
    except OllamaError as exc:
        logger.warning(
            "Ollama request failed: code=%s status=%s",
            exc.code,
            exc.status_code,
        )
        raise ServiceError(exc.status_code, exc.code, exc.detail) from exc

    return ChatResponse(response=result.response, model=result.model)


def _validate_messages(messages: list[ChatMessage]) -> None:
    if len(messages) > MAX_MESSAGES:
        raise ServiceError(422, "invalid_request", "Too many messages.")

    total_chars = 0
    for message in messages:
        if message.role not in ("user", "assistant"):
            raise ServiceError(422, "invalid_request", "Invalid message role.")
        if not message.content.strip():
            raise ServiceError(422, "invalid_request", "Empty message content.")
        if len(message.content) > MAX_MESSAGE_CHARS:
            raise ServiceError(422, "invalid_request", "Message is too long.")
        total_chars += len(message.content)

    if total_chars > MAX_TOTAL_CHARS:
        raise ServiceError(422, "invalid_request", "Conversation is too long.")
    if messages[-1].role != "user":
        raise ServiceError(
            422,
            "invalid_request",
            "The final message must be from the user.",
        )


def _extract_retrieval_token(request: Request) -> str:
    values = request.headers.getlist(RETRIEVAL_HEADER)
    if len(values) != 1:
        raise ServiceError(
            401,
            "invalid_retrieval_context",
            "Invalid retrieval context.",
        )
    token = values[0].strip()
    if (
        not token
        or len(token) > MAX_RETRIEVAL_TOKEN_CHARS
        or not _RETRIEVAL_TOKEN_PATTERN.fullmatch(token)
    ):
        raise ServiceError(
            401,
            "invalid_retrieval_context",
            "Invalid retrieval context.",
        )
    return token
