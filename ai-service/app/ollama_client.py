import asyncio
import json
import math
from dataclasses import dataclass
from typing import Any

import httpx
import ollama
from ollama import AsyncClient, ResponseError


class OllamaError(Exception):
    def __init__(
        self,
        detail: str,
        status_code: int = 503,
        code: str = "ollama_unavailable",
    ):
        super().__init__(detail)
        self.detail = detail
        self.status_code = status_code
        self.code = code


class OllamaUnavailableError(OllamaError):
    def __init__(self, detail: str = "Ollama is unavailable."):
        super().__init__(detail, 503, "ollama_unavailable")


class OllamaTimeoutError(OllamaError):
    def __init__(self, detail: str = "Ollama did not respond in time."):
        super().__init__(detail, 504, "ollama_timeout")


class OllamaModelNotFoundError(OllamaError):
    def __init__(self, model: str):
        super().__init__(
            f"Model '{model}' is not available.",
            404,
            "model_not_found",
        )
        self.model = model


@dataclass(frozen=True)
class OllamaToolCall:
    name: str
    arguments: dict[str, Any]


@dataclass(frozen=True)
class OllamaChatResult:
    content: str
    tool_calls: tuple[OllamaToolCall, ...]
    model: str


class OllamaClient:
    def __init__(self, base_url: str, default_model: str, timeout_seconds: float):
        self.base_url = base_url.rstrip("/")
        self.default_model = default_model
        self.timeout_seconds = timeout_seconds

    def _client(self, timeout_seconds: float | None = None) -> AsyncClient:
        timeout = (
            self.timeout_seconds
            if timeout_seconds is None
            else timeout_seconds
        )
        return AsyncClient(host=self.base_url, timeout=timeout)

    async def check_health(self, model: str | None = None) -> None:
        selected_model = self._resolve_model(model)
        try:
            payload = await self._client().list()
        except (
            ResponseError,
            ollama.RequestError,
            httpx.HTTPError,
            ConnectionError,
            OSError,
            TimeoutError,
            asyncio.TimeoutError,
        ) as exc:
            raise OllamaUnavailableError() from exc
        except Exception as exc:
            raise OllamaUnavailableError() from exc

        models = self._extract_models(payload)
        names: set[str] = set()
        for item in models:
            for key in ("model", "name"):
                value = item.get(key)
                if isinstance(value, str) and value:
                    names.add(value)
        candidate_names = {selected_model}
        if ":" not in selected_model:
            candidate_names.add(f"{selected_model}:latest")
        if names.isdisjoint(candidate_names):
            raise OllamaModelNotFoundError(selected_model)

    async def chat(
        self,
        messages: list[dict],
        model: str | None = None,
        *,
        tools: list[dict] | tuple[dict, ...] | None = None,
        timeout_seconds: float | None = None,
    ) -> OllamaChatResult:
        selected_model = self._resolve_model(model)
        effective_timeout = self._resolve_timeout(timeout_seconds)
        request_kwargs: dict[str, Any] = {
            "model": selected_model,
            "messages": messages,
            "stream": False,
        }
        if tools is not None:
            request_kwargs["tools"] = tools

        try:
            body = await self._client(effective_timeout).chat(
                **request_kwargs
            )
        except ResponseError as exc:
            detail = str(getattr(exc, "error", "") or exc)
            if exc.status_code == 404 or "not found" in detail.lower():
                raise OllamaModelNotFoundError(selected_model) from exc
            raise OllamaUnavailableError() from exc
        except (httpx.TimeoutException, TimeoutError, asyncio.TimeoutError) as exc:
            raise OllamaTimeoutError() from exc
        except (
            ollama.RequestError,
            httpx.TransportError,
            ConnectionError,
            OSError,
        ) as exc:
            raise OllamaUnavailableError() from exc
        except Exception as exc:
            raise OllamaUnavailableError() from exc

        try:
            content, tool_calls = self._extract_message(body)
            response_model = self._extract_model(body) or selected_model
        except OllamaError:
            raise
        except Exception as exc:
            raise self._invalid_response() from exc

        if not content and not tool_calls:
            raise self._invalid_response()

        return OllamaChatResult(
            content=content,
            tool_calls=tool_calls,
            model=response_model,
        )

    def _resolve_model(self, model: str | None) -> str:
        candidate = model.strip() if isinstance(model, str) else ""
        return candidate or self.default_model

    def _resolve_timeout(self, timeout_seconds: float | None) -> float:
        if timeout_seconds is None:
            return self.timeout_seconds
        if (
            isinstance(timeout_seconds, bool)
            or not isinstance(timeout_seconds, (int, float))
            or not math.isfinite(timeout_seconds)
            or timeout_seconds <= 0
        ):
            raise ValueError("Timeout must be a positive number.")
        return min(self.timeout_seconds, float(timeout_seconds))

    @staticmethod
    def _invalid_response() -> OllamaError:
        return OllamaError(
            "Ollama returned an invalid response.",
            502,
            "ollama_invalid_response",
        )

    @staticmethod
    def _extract_models(payload: object) -> list[dict]:
        if hasattr(payload, "model_dump"):
            payload = payload.model_dump()
        if isinstance(payload, dict):
            models = payload.get("models", [])
        else:
            models = getattr(payload, "models", [])
        if not isinstance(models, list):
            return []
        result = []
        for item in models:
            if hasattr(item, "model_dump"):
                item = item.model_dump()
            if isinstance(item, dict):
                result.append(item)
        return result

    @staticmethod
    def _extract_message(
        body: object,
    ) -> tuple[str, tuple[OllamaToolCall, ...]]:
        if hasattr(body, "model_dump"):
            body = body.model_dump()
        if not isinstance(body, dict):
            raise OllamaClient._invalid_response()
        message = body.get("message")
        if not isinstance(message, dict):
            raise OllamaClient._invalid_response()

        raw_content = message.get("content", "")
        if raw_content is None:
            raw_content = ""
        if not isinstance(raw_content, str):
            raise OllamaClient._invalid_response()

        raw_tool_calls = message.get("tool_calls")
        if raw_tool_calls is None:
            raw_tool_calls = []
        if not isinstance(raw_tool_calls, list):
            raise OllamaClient._invalid_response()

        tool_calls: list[OllamaToolCall] = []
        for raw_call in raw_tool_calls:
            if not isinstance(raw_call, dict):
                raise OllamaClient._invalid_response()
            function = raw_call.get("function")
            if not isinstance(function, dict):
                raise OllamaClient._invalid_response()
            name = function.get("name")
            if not isinstance(name, str) or not name.strip():
                raise OllamaClient._invalid_response()
            if "arguments" not in function:
                raise OllamaClient._invalid_response()
            arguments = function["arguments"]
            if not isinstance(arguments, dict):
                raise OllamaClient._invalid_response()
            if any(not isinstance(key, str) for key in arguments):
                raise OllamaClient._invalid_response()
            try:
                json.dumps(
                    arguments,
                    ensure_ascii=False,
                    separators=(",", ":"),
                    allow_nan=False,
                )
            except (TypeError, ValueError) as exc:
                raise OllamaClient._invalid_response() from exc
            tool_calls.append(
                OllamaToolCall(
                    name=name.strip(),
                    arguments=dict(arguments),
                )
            )

        return raw_content.strip(), tuple(tool_calls)

    @staticmethod
    def _extract_model(body: object) -> str | None:
        if hasattr(body, "model_dump"):
            body = body.model_dump()
        if isinstance(body, dict):
            model = body.get("model")
            return model if isinstance(model, str) and model else None
        model = getattr(body, "model", None)
        return model if isinstance(model, str) and model else None
