import asyncio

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


class OllamaClient:
    def __init__(self, base_url: str, default_model: str, timeout_seconds: float):
        self.base_url = base_url.rstrip("/")
        self.default_model = default_model
        self.timeout_seconds = timeout_seconds

    def _client(self) -> AsyncClient:
        return AsyncClient(host=self.base_url, timeout=self.timeout_seconds)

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
        self, messages: list[dict], model: str | None = None
    ) -> tuple[str, str]:
        selected_model = self._resolve_model(model)

        try:
            body = await self._client().chat(
                model=selected_model,
                messages=messages,
                stream=False,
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

        content = self._extract_content(body)
        if not isinstance(content, str) or not content.strip():
            raise OllamaError(
                "Ollama returned an empty response.",
                502,
                "ollama_invalid_response",
            )

        response_model = self._extract_model(body)
        return content.strip(), response_model or selected_model

    def _resolve_model(self, model: str | None) -> str:
        candidate = model.strip() if isinstance(model, str) else ""
        return candidate or self.default_model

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
    def _extract_content(body: object) -> str | None:
        if hasattr(body, "model_dump"):
            body = body.model_dump()
        if isinstance(body, dict):
            message = body.get("message")
            if isinstance(message, dict):
                content = message.get("content")
                return content if isinstance(content, str) else None
        message = getattr(body, "message", None)
        if message is not None:
            content = getattr(message, "content", None)
            return content if isinstance(content, str) else None
        return None

    @staticmethod
    def _extract_model(body: object) -> str | None:
        if hasattr(body, "model_dump"):
            body = body.model_dump()
        if isinstance(body, dict):
            model = body.get("model")
            return model if isinstance(model, str) and model else None
        model = getattr(body, "model", None)
        return model if isinstance(model, str) and model else None
