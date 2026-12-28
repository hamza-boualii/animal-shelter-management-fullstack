import asyncio
from decimal import Decimal

import httpx
import pytest

from app.retrieval_client import RetrievalClient, RetrievalError

TOKEN = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl"


def run(coro):
    return asyncio.run(coro)


def make_client(handler):
    return RetrievalClient(
        "http://java.internal:8081",
        3.0,
        10.0,
        transport=httpx.MockTransport(handler),
    )


def test_animals_summary_succeeds_and_sends_the_token_header():
    seen = []

    def handler(request):
        seen.append(request)
        return httpx.Response(
            200,
            json={"total": 3, "byStatus": {"DISPONIBLE": 2, "ADOPTE": 1}},
        )

    summary = run(make_client(handler).animals_summary(TOKEN))

    assert summary.total == 3
    assert summary.by_status == {"DISPONIBLE": 2, "ADOPTE": 1}
    assert len(seen) == 1
    assert seen[0].url.path == "/internal/assistant/animals/summary"
    assert seen[0].headers["X-Rafiq-Retrieval-Token"] == TOKEN
    assert seen[0].headers["Accept"] == "application/json"


def test_pending_adoptions_sends_a_bounded_limit_and_parses_items():
    seen = []

    def handler(request):
        seen.append(request)
        return httpx.Response(
            200,
            json={
                "pendingCount": 4,
                "returnedCount": 2,
                "items": [
                    {
                        "id": 9,
                        "animalId": 3,
                        "animalName": "Milo",
                        "animalSpecies": "CHAT",
                        "requestDate": "2026-12-01",
                    },
                    {
                        "id": 10,
                        "animalId": 4,
                        "animalName": None,
                        "animalSpecies": None,
                        "requestDate": None,
                    },
                ],
            },
        )

    result = run(make_client(handler).pending_adoptions(TOKEN, limit=99))

    assert result.pending_count == 4
    assert result.returned_count == 2
    assert result.items[0].animal_name == "Milo"
    assert result.items[1].animal_id == 4
    assert seen[0].url.params["limit"] == "20"


def test_medical_summary_parses_truncated_cases():
    def handler(request):
        return httpx.Response(
            200,
            json={
                "totalCases": 5,
                "withActiveTreatment": 2,
                "withAllergies": 1,
                "sterilised": 3,
                "items": [
                    {
                        "animalId": 7,
                        "animalName": "Nina",
                        "treatments": "Antibiotiques",
                        "allergies": None,
                        "sterilised": True,
                    }
                ],
            },
        )

    summary = run(make_client(handler).medical_summary(TOKEN, limit=5))

    assert summary.total_cases == 5
    assert summary.items[0].animal_name == "Nina"
    assert summary.items[0].treatments == "Antibiotiques"


def test_donation_summary_parses_exact_decimal_amount():
    def handler(request):
        return httpx.Response(
            200,
            json={
                "totalDonations": 3,
                "moneyDonations": 2,
                "inKindDonations": 1,
                "totalMoneyAmount": 125.5,
            },
        )

    summary = run(make_client(handler).donation_summary(TOKEN))

    assert summary.total_donations == 3
    assert summary.total_money_amount == Decimal("125.5")


def test_invalid_token_is_rejected_before_any_request():
    calls = []

    def handler(request):
        calls.append(request)
        return httpx.Response(200, json={})

    with pytest.raises(RetrievalError) as excinfo:
        run(make_client(handler).animals_summary("not-a-token"))

    assert excinfo.value.code == "retrieval_auth_failed"
    assert calls == []


def test_401_maps_to_auth_failed():
    def handler(request):
        return httpx.Response(401, json={"erreur": "Authentification requise."})

    with pytest.raises(RetrievalError) as excinfo:
        run(make_client(handler).animals_summary(TOKEN))

    assert excinfo.value.code == "retrieval_auth_failed"
    assert excinfo.value.status_code == 502


def test_403_maps_to_forbidden():
    def handler(request):
        return httpx.Response(403, json={"erreur": "Acces refuse."})

    with pytest.raises(RetrievalError) as excinfo:
        run(make_client(handler).pending_adoptions(TOKEN))

    assert excinfo.value.code == "retrieval_forbidden"


def test_500_maps_to_unavailable():
    def handler(request):
        return httpx.Response(500, text="boom")

    with pytest.raises(RetrievalError) as excinfo:
        run(make_client(handler).donation_summary(TOKEN))

    assert excinfo.value.code == "retrieval_unavailable"
    assert excinfo.value.status_code == 503


def test_read_timeout_maps_to_timeout():
    def handler(request):
        raise httpx.ReadTimeout("slow", request=request)

    with pytest.raises(RetrievalError) as excinfo:
        run(make_client(handler).animals_summary(TOKEN))

    assert excinfo.value.code == "retrieval_timeout"
    assert excinfo.value.status_code == 504


def test_connect_timeout_maps_to_unavailable():
    def handler(request):
        raise httpx.ConnectTimeout("connect slow", request=request)

    with pytest.raises(RetrievalError) as excinfo:
        run(make_client(handler).animals_summary(TOKEN))

    assert excinfo.value.code == "retrieval_unavailable"
    assert excinfo.value.status_code == 503


@pytest.mark.parametrize(
    "url",
    [
        "",
        "   ",
        "ftp://127.0.0.1:8081",
        "http://user:secret@127.0.0.1:8081",
        "http://127.0.0.1:8081/prefix",
        "http://127.0.0.1:8081?x=1",
        "http://127.0.0.1:8081#fragment",
        "not-a-url",
    ],
)
def test_invalid_base_url_is_rejected(url):
    with pytest.raises(ValueError):
        RetrievalClient(url, 3.0, 10.0)


def test_non_positive_timeouts_are_rejected():
    with pytest.raises(ValueError):
        RetrievalClient("http://127.0.0.1:8081", 0, 10.0)
    with pytest.raises(ValueError):
        RetrievalClient("http://127.0.0.1:8081", 3.0, 0)


def test_connection_failure_maps_to_unavailable():
    def handler(request):
        raise httpx.ConnectError("refused", request=request)

    with pytest.raises(RetrievalError) as excinfo:
        run(make_client(handler).medical_summary(TOKEN))

    assert excinfo.value.code == "retrieval_unavailable"
    assert excinfo.value.status_code == 503


def test_malformed_json_maps_to_invalid_response():
    def handler(request):
        return httpx.Response(200, text="not json")

    with pytest.raises(RetrievalError) as excinfo:
        run(make_client(handler).animals_summary(TOKEN))

    assert excinfo.value.code == "retrieval_invalid_response"


def test_missing_required_field_maps_to_invalid_response():
    def handler(request):
        return httpx.Response(200, json={"total": 1})

    with pytest.raises(RetrievalError) as excinfo:
        run(make_client(handler).animals_summary(TOKEN))

    assert excinfo.value.code == "retrieval_invalid_response"


def test_negative_money_amount_maps_to_invalid_response():
    def handler(request):
        return httpx.Response(
            200,
            json={
                "totalDonations": 1,
                "moneyDonations": 1,
                "inKindDonations": 0,
                "totalMoneyAmount": -5,
            },
        )

    with pytest.raises(RetrievalError) as excinfo:
        run(make_client(handler).donation_summary(TOKEN))

    assert excinfo.value.code == "retrieval_invalid_response"


def test_errors_never_contain_the_retrieval_token():
    def handler(request):
        return httpx.Response(401, json={"erreur": "refused"})

    with pytest.raises(RetrievalError) as excinfo:
        run(make_client(handler).animals_summary(TOKEN))

    assert TOKEN not in str(excinfo.value)
    assert TOKEN not in excinfo.value.detail
