import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    ollama_url: str
    ollama_model: str
    request_timeout_seconds: float


def get_settings() -> Settings:
    ollama_url = os.getenv("OLLAMA_URL", "http://localhost:11434").rstrip("/")
    ollama_model = os.getenv("OLLAMA_MODEL", "qwen2.5:3b").strip() or "qwen2.5:3b"
    timeout_raw = os.getenv("REQUEST_TIMEOUT_SECONDS", "120").strip()
    try:
        request_timeout_seconds = float(timeout_raw)
    except ValueError:
        request_timeout_seconds = 120.0
    if request_timeout_seconds <= 0:
        request_timeout_seconds = 120.0
    return Settings(
        ollama_url=ollama_url,
        ollama_model=ollama_model,
        request_timeout_seconds=request_timeout_seconds,
    )
