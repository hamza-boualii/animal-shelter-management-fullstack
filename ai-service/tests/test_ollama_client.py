import asyncio

import httpx
import ollama
import pytest
from ollama import ChatResponse, ResponseError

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
    seen_timeouts = []

    def fake_client(timeout_seconds=None):
        seen_timeouts.append(timeout_seconds)
        return fake

    monkeypatch.setattr(client, "_client", fake_client)
    return client, seen_timeouts


def test_chat_passes_messages_and_returns_content(monkeypatch):
    fake = FakeOllamaClient(
        result={
            "message": {"content": "  Bonjour  "},
            "model": "rafiq:latest",
        }
    )
    client, seen_timeouts = make_client(monkeypatch, fake)
    messages = [{"role": "user", "content": "Salut"}]

    result = asyncio.run(client.chat(messages=messages))

    assert result.content == "Bonjour"
    assert result.model == "rafiq:latest"
    assert result.tool_calls == ()
    assert fake.kwargs["messages"] == messages
    assert fake.kwargs["model"] == "rafiq"
    assert fake.kwargs["stream"] is False
    assert "tools" not in fake.kwargs
    assert seen_timeouts == [10.0]


def test_chat_forwards_tools_when_supplied(monkeypatch):
    fake = FakeOllamaClient(
        result={"message": {"content": "Bonjour"}, "model": "rafiq"}
    )
    client, _ = make_client(monkeypatch, fake)
    tools = [
        {
            "type": "function",
            "function": {
                "name": "get_animals_summary",
                "description": "Summary",
                "parameters": {
                    "type": "object",
                    "properties": {},
                    "required": [],
                },
            },
        }
    ]

    asyncio.run(
        client.chat(
            messages=[{"role": "user", "content": "Salut"}],
            tools=tools,
        )
    )

    assert fake.kwargs["tools"] == tools
    assert fake.kwargs["stream"] is False


def test_chat_caps_timeout_to_the_remaining_budget(monkeypatch):
    fake = FakeOllamaClient(
        result={"message": {"content": "Bonjour"}, "model": "rafiq"}
    )
    client, seen_timeouts = make_client(monkeypatch, fake)

    asyncio.run(
        client.chat(
            messages=[{"role": "user", "content": "Salut"}],
            timeout_seconds=4.5,
        )
    )
    asyncio.run(
        client.chat(
            messages=[{"role": "user", "content": "Salut"}],
            timeout_seconds=50,
        )
    )

    assert seen_timeouts == [4.5, 10.0]


@pytest.mark.parametrize("timeout", [0, -1, True, float("nan"), "5"])
def test_chat_rejects_invalid_timeout_override(monkeypatch, timeout):
    fake = FakeOllamaClient(
        result={"message": {"content": "Bonjour"}, "model": "rafiq"}
    )
    client, _ = make_client(monkeypatch, fake)

    with pytest.raises(ValueError):
        asyncio.run(
            client.chat(
                messages=[{"role": "user", "content": "Salut"}],
                timeout_seconds=timeout,
            )
        )


def test_chat_parses_tool_calls_with_empty_content(monkeypatch):
    fake = FakeOllamaClient(
        result=ChatResponse.model_validate(
            {
                "model": "rafiq:latest",
                "message": {
                    "role": "assistant",
                    "content": "",
                    "tool_calls": [
                        {
                            "function": {
                                "name": "get_pending_adoptions",
                                "arguments": {"limit": 5},
                            }
                        }
                    ],
                },
            }
        )
    )
    client, _ = make_client(monkeypatch, fake)

    result = asyncio.run(
        client.chat(
            messages=[{"role": "user", "content": "Salut"}],
            tools=[],
        )
    )

    assert result.content == ""
    assert result.model == "rafiq:latest"
    assert len(result.tool_calls) == 1
    assert result.tool_calls[0].name == "get_pending_adoptions"
    assert result.tool_calls[0].arguments == {"limit": 5}


def test_chat_accepts_tool_calls_with_assistant_content(monkeypatch):
    fake = FakeOllamaClient(
        result={
            "message": {
                "content": " Je vérifie. ",
                "tool_calls": [
                    {
                        "function": {
                            "name": "get_animals_summary",
                            "arguments": {},
                        }
                    }
                ],
            }
        }
    )
    client, _ = make_client(monkeypatch, fake)

    result = asyncio.run(
        client.chat(messages=[{"role": "user", "content": "Salut"}])
    )

    assert result.content == "Je vérifie."
    assert result.tool_calls[0].name == "get_animals_summary"
    assert result.tool_calls[0].arguments == {}


def test_chat_falls_back_to_selected_model(monkeypatch):
    fake = FakeOllamaClient(result={"message": {"content": "Bonjour"}})
    client, _ = make_client(monkeypatch, fake)

    result = asyncio.run(
        client.chat(messages=[{"role": "user", "content": "Salut"}])
    )

    assert result.model == "rafiq"


def test_chat_maps_timeout(monkeypatch):
    fake = FakeOllamaClient(error=httpx.ReadTimeout("slow"))
    client, _ = make_client(monkeypatch, fake)

    with pytest.raises(OllamaTimeoutError):
        asyncio.run(
            client.chat(messages=[{"role": "user", "content": "Salut"}])
        )


def test_chat_maps_connection_failure(monkeypatch):
    fake = FakeOllamaClient(error=ConnectionError("refused"))
    client, _ = make_client(monkeypatch, fake)

    with pytest.raises(OllamaUnavailableError):
        asyncio.run(
            client.chat(messages=[{"role": "user", "content": "Salut"}])
        )


def test_chat_maps_missing_model(monkeypatch):
    fake = FakeOllamaClient(error=ResponseError("not found", 404))
    client, _ = make_client(monkeypatch, fake)

    with pytest.raises(OllamaModelNotFoundError):
        asyncio.run(
            client.chat(messages=[{"role": "user", "content": "Salut"}])
        )


def test_chat_maps_upstream_error_to_unavailable(monkeypatch):
    fake = FakeOllamaClient(error=ResponseError("boom", 500))
    client, _ = make_client(monkeypatch, fake)

    with pytest.raises(OllamaUnavailableError):
        asyncio.run(
            client.chat(messages=[{"role": "user", "content": "Salut"}])
        )


def test_chat_rejects_empty_response(monkeypatch):
    fake = FakeOllamaClient(result={"message": {"content": "   "}})
    client, _ = make_client(monkeypatch, fake)

    with pytest.raises(OllamaError) as excinfo:
        asyncio.run(
            client.chat(messages=[{"role": "user", "content": "Salut"}])
        )

    assert excinfo.value.status_code == 502
    assert excinfo.value.code == "ollama_invalid_response"


@pytest.mark.parametrize(
    "body",
    [
        "not-an-object",
        {},
        {"message": None},
        {"message": {"content": 123}},
        {"message": {"content": "Bonjour", "tool_calls": "bad"}},
        {"message": {"content": "Bonjour", "tool_calls": ["bad"]}},
        {"message": {"content": "Bonjour", "tool_calls": [{}]}},
        {
            "message": {
                "content": "Bonjour",
                "tool_calls": [{"function": "bad"}],
            }
        },
        {
            "message": {
                "content": "Bonjour",
                "tool_calls": [{"function": {"name": " ", "arguments": {}}}],
            }
        },
        {
            "message": {
                "content": "Bonjour",
                "tool_calls": [{"function": {"name": "tool"}}],
            }
        },
        {
            "message": {
                "content": "Bonjour",
                "tool_calls": [{"function": {"name": "tool", "arguments": []}}],
            }
        },
        {
            "message": {
                "content": "Bonjour",
                "tool_calls": [
                    {
                        "function": {
                            "name": "tool",
                            "arguments": {1: "bad"},
                        }
                    }
                ],
            }
        },
    ],
)
def test_chat_rejects_malformed_tool_call_structure(monkeypatch, body):
    fake = FakeOllamaClient(result=body)
    client, _ = make_client(monkeypatch, fake)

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
    monkeypatch.setattr(client, "_client", lambda *_: TimeoutHealthClient())

    with pytest.raises(OllamaUnavailableError):
        asyncio.run(client.check_health())
