import base64
import binascii
import os
from dataclasses import dataclass, field

_MIN_SECRET_BYTES = 32


@dataclass(frozen=True)
class Settings:
    ollama_url: str
    ollama_model: str
    request_timeout_seconds: float
    internal_jwt_secret: bytes = field(repr=False)
    assertion_issuer: str = "rafiq-java"
    assertion_audience: str = "rafiq-ai-service"
    assertion_leeway_seconds: float = 5.0
    replay_cache_max_entries: int = 4096
    java_internal_url: str = "http://127.0.0.1:8081"
    retrieval_connect_timeout_seconds: float = 3.0
    retrieval_timeout_seconds: float = 10.0


def get_settings() -> Settings:
    ollama_url = os.getenv("OLLAMA_URL", "http://localhost:11434").rstrip("/")
    ollama_model = os.getenv("OLLAMA_MODEL", "rafiq").strip() or "rafiq"
    request_timeout_seconds = _positive_float(
        "REQUEST_TIMEOUT_SECONDS", 120.0
    )
    assertion_leeway_seconds = _non_negative_float(
        "RAFIQ_ASSERTION_LEEWAY_SECONDS", 5.0
    )
    replay_cache_max_entries = _positive_int(
        "RAFIQ_REPLAY_CACHE_MAX_ENTRIES", 4096
    )
    java_internal_url = (
        os.getenv("JAVA_INTERNAL_URL", "http://127.0.0.1:8081").strip()
        or "http://127.0.0.1:8081"
    ).rstrip("/")
    retrieval_connect_timeout_seconds = _positive_float(
        "JAVA_RETRIEVAL_CONNECT_TIMEOUT_SECONDS", 3.0
    )
    retrieval_timeout_seconds = _positive_float(
        "JAVA_RETRIEVAL_TIMEOUT_SECONDS", 10.0
    )
    return Settings(
        ollama_url=ollama_url,
        ollama_model=ollama_model,
        request_timeout_seconds=request_timeout_seconds,
        internal_jwt_secret=_read_secret(),
        assertion_issuer=os.getenv("RAFIQ_ASSERTION_ISSUER", "rafiq-java").strip()
        or "rafiq-java",
        assertion_audience=os.getenv(
            "RAFIQ_ASSERTION_AUDIENCE", "rafiq-ai-service"
        ).strip()
        or "rafiq-ai-service",
        assertion_leeway_seconds=assertion_leeway_seconds,
        replay_cache_max_entries=replay_cache_max_entries,
        java_internal_url=java_internal_url,
        retrieval_connect_timeout_seconds=retrieval_connect_timeout_seconds,
        retrieval_timeout_seconds=retrieval_timeout_seconds,
    )


def _read_secret() -> bytes:
    raw = os.getenv("RAFIQ_INTERNAL_JWT_SECRET", "").strip()
    if not raw:
        raise RuntimeError(
            "RAFIQ_INTERNAL_JWT_SECRET is required and must contain at least "
            "32 random bytes encoded as Base64 URL-safe without padding."
        )
    padded = raw + "=" * (-len(raw) % 4)
    try:
        secret = base64.b64decode(
            padded.encode("ascii"), altchars=b"-_", validate=True
        )
    except (binascii.Error, UnicodeEncodeError, ValueError) as exc:
        raise RuntimeError(
            "RAFIQ_INTERNAL_JWT_SECRET is not valid Base64 URL-safe data."
        ) from exc
    if len(secret) < _MIN_SECRET_BYTES:
        raise RuntimeError(
            "RAFIQ_INTERNAL_JWT_SECRET must decode to at least 32 bytes."
        )
    return secret


def _positive_float(name: str, default: float) -> float:
    try:
        value = float(os.getenv(name, str(default)).strip())
    except ValueError:
        return default
    return value if value > 0 else default


def _non_negative_float(name: str, default: float) -> float:
    try:
        value = float(os.getenv(name, str(default)).strip())
    except ValueError:
        return default
    return value if value >= 0 else default


def _positive_int(name: str, default: int) -> int:
    try:
        value = int(os.getenv(name, str(default)).strip())
    except ValueError:
        return default
    return value if value >= 1 else default
