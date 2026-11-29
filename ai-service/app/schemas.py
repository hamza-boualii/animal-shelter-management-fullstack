from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class ChatMessage(BaseModel):
    model_config = ConfigDict(extra="forbid")

    role: Literal["system", "user", "assistant"]
    content: str = Field(min_length=1)


class ChatRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    message: str = Field(min_length=1)
    history: list[ChatMessage] = Field(default_factory=list)
    model: str | None = Field(default=None, min_length=1)


class ChatResponse(BaseModel):
    response: str
    model: str


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    service: Literal["up", "down"]
    ollama: Literal["up", "down"]
    model: str
    detail: str | None = None
