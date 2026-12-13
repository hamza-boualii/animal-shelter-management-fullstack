import base64

import pytest

from app.config import get_settings


def _b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")


def _clear_assertion_env(monkeypatch):
    for name in (
        "RAFIQ_ASSERTION_ISSUER",
        "RAFIQ_ASSERTION_AUDIENCE",
        "RAFIQ_ASSERTION_LEEWAY_SECONDS",
        "RAFIQ_REPLAY_CACHE_MAX_ENTRIES",
        "REQUEST_TIMEOUT_SECONDS",
    ):
        monkeypatch.delenv(name, raising=False)


def test_missing_secret_is_rejected(monkeypatch):
    monkeypatch.delenv("RAFIQ_INTERNAL_JWT_SECRET", raising=False)

    with pytest.raises(RuntimeError) as excinfo:
        get_settings()

    assert "RAFIQ_INTERNAL_JWT_SECRET" in str(excinfo.value)


def test_short_secret_is_rejected(monkeypatch):
    monkeypatch.setenv("RAFIQ_INTERNAL_JWT_SECRET", _b64(b"short"))

    with pytest.raises(RuntimeError):
        get_settings()


def test_invalid_base64_secret_is_rejected(monkeypatch):
    monkeypatch.setenv("RAFIQ_INTERNAL_JWT_SECRET", "!!!!not-base64!!!!")

    with pytest.raises(RuntimeError):
        get_settings()


def test_valid_secret_is_decoded_and_defaults_are_applied(monkeypatch):
    secret = b"a" * 32
    monkeypatch.setenv("RAFIQ_INTERNAL_JWT_SECRET", _b64(secret))
    _clear_assertion_env(monkeypatch)

    settings = get_settings()

    assert settings.internal_jwt_secret == secret
    assert settings.assertion_issuer == "rafiq-java"
    assert settings.assertion_audience == "rafiq-ai-service"
    assert settings.assertion_leeway_seconds == 5.0
    assert settings.replay_cache_max_entries == 4096
    assert settings.request_timeout_seconds == 120.0


def test_secret_is_not_in_settings_repr(monkeypatch):
    secret = b"a" * 32
    encoded = _b64(secret)
    monkeypatch.setenv("RAFIQ_INTERNAL_JWT_SECRET", encoded)

    settings = get_settings()

    assert encoded not in repr(settings)
    assert str(secret) not in repr(settings)


def test_assertion_settings_are_configurable(monkeypatch):
    monkeypatch.setenv("RAFIQ_INTERNAL_JWT_SECRET", _b64(b"b" * 32))
    monkeypatch.setenv("RAFIQ_ASSERTION_ISSUER", "custom-issuer")
    monkeypatch.setenv("RAFIQ_ASSERTION_AUDIENCE", "custom-audience")
    monkeypatch.setenv("RAFIQ_ASSERTION_LEEWAY_SECONDS", "0")
    monkeypatch.setenv("RAFIQ_REPLAY_CACHE_MAX_ENTRIES", "12")
    monkeypatch.setenv("REQUEST_TIMEOUT_SECONDS", "45")

    settings = get_settings()

    assert settings.assertion_issuer == "custom-issuer"
    assert settings.assertion_audience == "custom-audience"
    assert settings.assertion_leeway_seconds == 0.0
    assert settings.replay_cache_max_entries == 12
    assert settings.request_timeout_seconds == 45.0


def test_invalid_numeric_settings_fall_back(monkeypatch):
    monkeypatch.setenv("RAFIQ_INTERNAL_JWT_SECRET", _b64(b"c" * 32))
    monkeypatch.setenv("REQUEST_TIMEOUT_SECONDS", "nope")
    monkeypatch.setenv("RAFIQ_ASSERTION_LEEWAY_SECONDS", "nope")
    monkeypatch.setenv("RAFIQ_REPLAY_CACHE_MAX_ENTRIES", "0")

    settings = get_settings()

    assert settings.request_timeout_seconds == 120.0
    assert settings.assertion_leeway_seconds == 5.0
    assert settings.replay_cache_max_entries == 4096
