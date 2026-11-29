from fastapi.testclient import TestClient

from app.main import create_app
from app.ollama_client import OllamaModelNotFoundError, OllamaUnavailableError


class HealthyClient:
    async def check_health(self, model=None):
        return None


class MissingModelClient:
    async def check_health(self, model=None):
        raise OllamaModelNotFoundError("qwen2.5:3b")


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
        "model": "qwen2.5:3b",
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
