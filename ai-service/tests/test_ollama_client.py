import asyncio

import httpx
import pytest
from ollama import ResponseError

from app.ollama_client import (
    OllamaClient,
    OllamaError,
    OllamaModelNotFoundError,
    OllamaTimeoutError,
    OllamaUnavailableError,
)


class FakeOllamaClient:
    def __init__(self, result=None, error=None):
        self.result = result
        self.error = error
        self.kwargs = None

    async def chat(self, **kwargs):
        self.kwargs = kwargs
        if self.error is not None:
            raise self.error
        return self.result


def make_client(monkeypatch, fake):
    client = OllamaClient("http://localhost:11434", "rafiq", 10.0)
    monkeypatch.setattr(client, "_client", lambda: fake)
    return client


def test_chat_passes_messages_and_returns_content(monkeypatch):
    fake = FakeOllamaClient(
        result={
            "message": {"content": "  Bonjour  "},
            "model": "rafiq:latest",
        }
    )
    client = make_client(monkeypatch, fake)
    messages = [{"role": "user", "content": "Salut"}]

    response, model = asyncio.run(client.chat(messages=messages))

    assert response == "Bonjour"
    assert model == "rafiq:latest"
    assert fake.kwargs["messages"] == messages
    assert fake.kwargs["model"] == "rafiq"
    assert fake.kwargs["stream"] is False


def test_chat_falls_back_to_selected_model(monkeypatch):
    fake = FakeOllamaClient(result={"message": {"content": "Bonjour"}})
    client = make_client(monkeypatch, fake)

    _, model = asyncio.run(
        client.chat(messages=[{"role": "user", "content": "Salut"}])
    )

    assert model == "rafiq"


def test_chat_maps_timeout(monkeypatch):
    fake = FakeOllamaClient(error=httpx.ReadTimeout("slow"))
    client = make_client(monkeypatch, fake)

    with pytest.raises(OllamaTimeoutError):
        asyncio.run(
            client.chat(messages=[{"role": "user", "content": "Salut"}])
        )


def test_chat_maps_connection_failure(monkeypatch):
    fake = FakeOllamaClient(error=ConnectionError("refused"))
    client = make_client(monkeypatch, fake)

    with pytest.raises(OllamaUnavailableError):
        asyncio.run(
            client.chat(messages=[{"role": "user", "content": "Salut"}])
        )


def test_chat_maps_missing_model(monkeypatch):
    fake = FakeOllamaClient(error=ResponseError("not found", 404))
    client = make_client(monkeypatch, fake)

    with pytest.raises(OllamaModelNotFoundError):
        asyncio.run(
            client.chat(messages=[{"role": "user", "content": "Salut"}])
        )


def test_chat_maps_upstream_error_to_unavailable(monkeypatch):
    fake = FakeOllamaClient(error=ResponseError("boom", 500))
    client = make_client(monkeypatch, fake)

    with pytest.raises(OllamaUnavailableError):
        asyncio.run(
            client.chat(messages=[{"role": "user", "content": "Salut"}])
        )


def test_chat_rejects_empty_response(monkeypatch):
    fake = FakeOllamaClient(result={"message": {"content": "   "}})
    client = make_client(monkeypatch, fake)

    with pytest.raises(OllamaError) as excinfo:
        asyncio.run(
            client.chat(messages=[{"role": "user", "content": "Salut"}])
        )

    assert excinfo.value.status_code == 502
    assert excinfo.value.code == "ollama_invalid_response"


def test_health_maps_timeout(monkeypatch):
    class TimeoutHealthClient:
        async def list(self):
            raise httpx.ReadTimeout("slow")

    client = OllamaClient("http://localhost:11434", "rafiq", 10.0)
    monkeypatch.setattr(client, "_client", lambda: TimeoutHealthClient())

    with pytest.raises(OllamaUnavailableError):
        asyncio.run(client.check_health())
