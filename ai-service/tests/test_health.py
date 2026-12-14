from fastapi.testclient import TestClient
import pytest

from app.main import create_app
from app.ollama_client import OllamaClient, OllamaModelNotFoundError, OllamaUnavailableError


class HealthyClient:
    async def check_health(self, model=None):
        return None


class MissingModelClient:
    async def check_health(self, model=None):
        raise OllamaModelNotFoundError("rafiq")


class UnavailableClient:
    async def check_health(self, model=None):
        raise OllamaUnavailableError("Ollama is unreachable at http://localhost:11434.")


def test_health_ok():
    app = create_app()
    app.state.ollama_client = HealthyClient()
    client = TestClient(app)

    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "service": "up",
        "ollama": "up",
        "model": "rafiq",
        "detail": None,
    }


def test_health_degraded_when_model_missing():
    app = create_app()
    app.state.ollama_client = MissingModelClient()
    client = TestClient(app)

    response = client.get("/health")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "degraded"
    assert body["service"] == "up"
    assert body["ollama"] == "down"
    assert "not available" in body["detail"]


def test_health_degraded_when_ollama_unavailable():
    app = create_app()
    app.state.ollama_client = UnavailableClient()
    client = TestClient(app)

    response = client.get("/health")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "degraded"
    assert body["ollama"] == "down"
    assert "unreachable" in body["detail"]


def test_ollama_client_check_health_matches_latest_tag(monkeypatch):
    import asyncio

    class FakeAsyncClient:
        async def list(self):
            return {"models": [{"name": "rafiq:latest", "model": "rafiq:latest"}]}

    client = OllamaClient("http://localhost:11434", "rafiq", 10.0)
    monkeypatch.setattr(client, "_client", lambda: FakeAsyncClient())

    asyncio.run(client.check_health())


def test_ollama_client_check_health_rejects_mismatched_tag(monkeypatch):
    import asyncio

    class FakeAsyncClient:
        async def list(self):
            return {"models": [{"name": "rafiq:v2", "model": "rafiq:v2"}]}

    client = OllamaClient("http://localhost:11434", "rafiq", 10.0)
    monkeypatch.setattr(client, "_client", lambda: FakeAsyncClient())

    with pytest.raises(OllamaModelNotFoundError):
        asyncio.run(client.check_health())
