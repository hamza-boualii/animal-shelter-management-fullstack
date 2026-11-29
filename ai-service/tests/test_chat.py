from fastapi.testclient import TestClient

from app.main import create_app
from app.ollama_client import OllamaModelNotFoundError, OllamaUnavailableError


class EchoClient:
    def __init__(self):
        self.calls = []

    async def chat(self, message, history, model=None):
        self.calls.append({"message": message, "history": history, "model": model})
        return "Bonjour depuis Rafiq", model or "qwen2.5:3b"


class UnavailableChatClient:
    async def chat(self, message, history, model=None):
        raise OllamaUnavailableError("Ollama is unreachable at http://localhost:11434.")


class MissingModelChatClient:
    async def chat(self, message, history, model=None):
        raise OllamaModelNotFoundError(model or "qwen2.5:3b")


def test_chat_returns_response_and_passes_history():
    app = create_app()
    fake_client = EchoClient()
    app.state.ollama_client = fake_client
    client = TestClient(app)

    payload = {
        "message": "Bonjour",
        "history": [
            {"role": "user", "content": "Salut"},
            {"role": "assistant", "content": "Salut !"},
        ],
    }
    response = client.post("/chat", json=payload)

    assert response.status_code == 200
    assert response.json() == {"response": "Bonjour depuis Rafiq", "model": "qwen2.5:3b"}
    assert fake_client.calls[0]["message"] == "Bonjour"
    assert len(fake_client.calls[0]["history"]) == 2
    assert fake_client.calls[0]["history"][0].role == "user"


def test_chat_validation_error_for_empty_message():
    app = create_app()
    app.state.ollama_client = EchoClient()
    client = TestClient(app)

    response = client.post("/chat", json={"message": ""})

    assert response.status_code == 422


def test_chat_returns_503_when_ollama_unavailable():
    app = create_app()
    app.state.ollama_client = UnavailableChatClient()
    client = TestClient(app)

    response = client.post("/chat", json={"message": "Bonjour"})

    assert response.status_code == 503
    assert "unreachable" in response.json()["detail"]


def test_chat_returns_404_when_model_missing():
    app = create_app()
    app.state.ollama_client = MissingModelChatClient()
    client = TestClient(app)

    response = client.post("/chat", json={"message": "Bonjour", "model": "missing-model"})

    assert response.status_code == 404
    assert "missing-model" in response.json()["detail"]
