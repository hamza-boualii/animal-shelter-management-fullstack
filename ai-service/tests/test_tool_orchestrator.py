import asyncio
import copy
import json
import time
from decimal import Decimal

import pytest

import app.tool_orchestrator as orchestrator_module
from app.errors import ServiceError
from app.ollama_client import (
    OllamaChatResult,
    OllamaError,
    OllamaModelNotFoundError,
    OllamaTimeoutError,
    OllamaToolCall,
    OllamaUnavailableError,
)
from app.request_context import RequestIdentity
from app.retrieval_client import (
    AnimalsSummary,
    DonationSummary,
    MedicalCaseItem,
    MedicalSummary,
    PendingAdoptionItem,
    PendingAdoptions,
    RetrievalError,
)
from app.tool_orchestrator import ToolOrchestrator
from app.tools import TOOL_DEFINITIONS

TOKEN = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl"
MESSAGES = [
    {"role": "system", "content": "Tu es Rafiq"},
    {"role": "user", "content": "Combien d'animaux avons-nous ?"},
]


class FakeOllamaClient:
    def __init__(self, results):
        self.results = list(results)
        self.calls = []

    async def chat(
        self,
        messages,
        model=None,
        *,
        tools=None,
        timeout_seconds=None,
    ):
        self.calls.append(
            {
                "messages": copy.deepcopy(messages),
                "model": model,
                "tools": tools,
                "timeout_seconds": timeout_seconds,
            }
        )
        if not self.results:
            raise AssertionError("Unexpected extra Ollama call")
        item = self.results.pop(0)
        if isinstance(item, BaseException):
            raise item
        if (
            isinstance(item, tuple)
            and len(item) == 3
            and item[0] == "sleep"
        ):
            await asyncio.sleep(item[1])
            item = item[2]
            if isinstance(item, BaseException):
                raise item
        return item


class FakeRetrievalClient:
    def __init__(self, error=None, delay=0.0):
        self.calls = []
        self.error = error
        self.delay = delay
        self.pending_override = None

    async def _record(self, method, token, limit=None):
        self.calls.append((method, token, limit))
        if self.delay:
            await asyncio.sleep(self.delay)
        if self.error is not None:
            raise self.error

    async def animals_summary(self, retrieval_token):
        await self._record("animals_summary", retrieval_token)
        return AnimalsSummary(
            total=3,
            by_status={"DISPONIBLE": 2, "ADOPTE": 1},
        )

    async def pending_adoptions(self, retrieval_token, limit=10):
        await self._record("pending_adoptions", retrieval_token, limit)
        if self.pending_override is not None:
            return self.pending_override
        return PendingAdoptions(
            pending_count=2,
            returned_count=1,
            items=[
                PendingAdoptionItem(
                    id=9,
                    animal_id=3,
                    animal_name="Milo",
                    animal_species="CHAT",
                    request_date="2026-12-01",
                )
            ],
        )

    async def medical_summary(self, retrieval_token, limit=10):
        await self._record("medical_summary", retrieval_token, limit)
        return MedicalSummary(
            total_cases=4,
            with_active_treatment=2,
            with_allergies=1,
            sterilised=3,
            items=[
                MedicalCaseItem(
                    animal_id=7,
                    animal_name="Nina",
                    treatments="Antibiotiques",
                    allergies=None,
                    sterilised=True,
                )
            ],
        )

    async def donation_summary(self, retrieval_token):
        await self._record("donation_summary", retrieval_token)
        return DonationSummary(
            total_donations=3,
            money_donations=2,
            in_kind_donations=1,
            total_money_amount=Decimal("125.50"),
        )


def identity():
    return RequestIdentity(
        personnel_id=1,
        role="PERSONNEL",
        retrieval_token=TOKEN,
        assertion_jti="jti",
    )


def result(content="", model="rafiq:latest", tool_calls=()):
    return OllamaChatResult(
        content=content,
        tool_calls=tuple(tool_calls),
        model=model,
    )


def tool_call(name, arguments=None):
    return OllamaToolCall(name=name, arguments=arguments or {})


def test_plain_chat_returns_response_without_retrieval():
    ollama = FakeOllamaClient([result("Bonjour depuis Rafiq")])
    retrieval = FakeRetrievalClient()
    orchestrator = ToolOrchestrator(ollama, retrieval)

    reply = asyncio.run(
        orchestrator.run(messages=MESSAGES, identity=identity())
    )

    assert reply.response == "Bonjour depuis Rafiq"
    assert reply.model == "rafiq:latest"
    assert len(ollama.calls) == 1
    assert ollama.calls[0]["tools"] == TOOL_DEFINITIONS
    assert 0 < ollama.calls[0]["timeout_seconds"] <= 170
    assert retrieval.calls == []


@pytest.mark.parametrize(
    "name,arguments,expected_method,expected_limit",
    [
        ("get_animals_summary", {}, "animals_summary", None),
        (
            "get_pending_adoptions",
            {"limit": 5},
            "pending_adoptions",
            5,
        ),
        ("get_medical_summary", {}, "medical_summary", 10),
        ("get_donations_summary", {}, "donation_summary", None),
    ],
)
def test_each_tool_is_executed_and_echoed_before_final_answer(
    name,
    arguments,
    expected_method,
    expected_limit,
):
    ollama = FakeOllamaClient(
        [
            result(
                "",
                tool_calls=[tool_call(name, arguments)],
            ),
            result("Voici les données"),
        ]
    )
    retrieval = FakeRetrievalClient()
    orchestrator = ToolOrchestrator(ollama, retrieval)

    reply = asyncio.run(
        orchestrator.run(messages=MESSAGES, identity=identity())
    )

    assert reply.response == "Voici les données"
    assert reply.model == "rafiq:latest"
    assert len(ollama.calls) == 2
    assert ollama.calls[0]["tools"] == TOOL_DEFINITIONS
    assert ollama.calls[1]["tools"] == TOOL_DEFINITIONS
    assert retrieval.calls == [(expected_method, TOKEN, expected_limit)]

    sent = ollama.calls[1]["messages"]
    assert sent[: len(MESSAGES)] == MESSAGES
    assistant = sent[-2]
    tool_message = sent[-1]
    assert assistant["role"] == "assistant"
    assert assistant["tool_calls"] == [
        {"function": {"name": name, "arguments": arguments}}
    ]
    assert tool_message["role"] == "tool"
    assert tool_message["tool_name"] == name
    payload = json.loads(tool_message["content"])
    assert payload["ok"] is True
    assert "data" in payload
    assert TOKEN not in json.dumps(ollama.calls)
    assert TOKEN not in reply.response


def test_multiple_calls_in_one_round_keep_original_order():
    ollama = FakeOllamaClient(
        [
            result(
                "Je vérifie.",
                tool_calls=[
                    tool_call("get_animals_summary"),
                    tool_call("get_donations_summary"),
                ],
            ),
            result("Réponse finale"),
        ]
    )
    retrieval = FakeRetrievalClient()
    orchestrator = ToolOrchestrator(ollama, retrieval)

    reply = asyncio.run(
        orchestrator.run(messages=MESSAGES, identity=identity())
    )

    assert reply.response == "Réponse finale"
    assert [call[0] for call in retrieval.calls] == [
        "animals_summary",
        "donation_summary",
    ]
    sent = ollama.calls[1]["messages"]
    assert sent[-3]["role"] == "assistant"
    assert sent[-3]["content"] == "Je vérifie."
    assert [call["function"]["name"] for call in sent[-3]["tool_calls"]] == [
        "get_animals_summary",
        "get_donations_summary",
    ]
    assert sent[-2]["role"] == "tool"
    assert sent[-2]["tool_name"] == "get_animals_summary"
    assert sent[-1]["role"] == "tool"
    assert sent[-1]["tool_name"] == "get_donations_summary"
    assert json.loads(sent[-2]["content"])["data"]["total"] == 3
    assert json.loads(sent[-1]["content"])["data"]["totalMoneyAmount"] == (
        "125.50"
    )


def test_unknown_tool_and_invalid_arguments_return_safe_errors_without_java():
    ollama = FakeOllamaClient(
        [
            result(
                "",
                tool_calls=[
                    tool_call("drop_table"),
                    tool_call("get_pending_adoptions", {"limit": 0}),
                ],
            ),
            result("Je n'ai pas pu récupérer ces données."),
        ]
    )
    retrieval = FakeRetrievalClient()
    orchestrator = ToolOrchestrator(ollama, retrieval)

    reply = asyncio.run(
        orchestrator.run(messages=MESSAGES, identity=identity())
    )

    assert reply.response == "Je n'ai pas pu récupérer ces données."
    assert retrieval.calls == []
    sent = ollama.calls[1]["messages"]
    assert json.loads(sent[-2]["content"]) == {
        "ok": False,
        "error": "unknown_tool",
    }
    assert sent[-2]["tool_name"] == "drop_table"
    assert json.loads(sent[-1]["content"]) == {
        "ok": False,
        "error": "invalid_arguments",
    }
    assert sent[-1]["tool_name"] == "get_pending_adoptions"
    assert TOKEN not in json.dumps(ollama.calls)


def test_per_round_limit_rejects_oversized_batch_before_execution():
    ollama = FakeOllamaClient(
        [
            result(
                "",
                tool_calls=[
                    tool_call("get_animals_summary"),
                    tool_call("get_donations_summary"),
                    tool_call("get_pending_adoptions"),
                ],
            )
        ]
    )
    retrieval = FakeRetrievalClient()
    orchestrator = ToolOrchestrator(ollama, retrieval)

    with pytest.raises(ServiceError) as excinfo:
        asyncio.run(
            orchestrator.run(messages=MESSAGES, identity=identity())
        )

    assert excinfo.value.status_code == 503
    assert excinfo.value.code == "assistant_tool_limit_exceeded"
    assert retrieval.calls == []
    assert len(ollama.calls) == 1


def test_two_rounds_four_tools_then_final_call_without_tools():
    ollama = FakeOllamaClient(
        [
            result(
                "",
                tool_calls=[
                    tool_call("get_animals_summary"),
                    tool_call("get_donations_summary"),
                ],
            ),
            result(
                "",
                tool_calls=[
                    tool_call("get_pending_adoptions", {"limit": 1}),
                    tool_call("get_medical_summary", {"limit": 2}),
                ],
            ),
            result("Synthèse finale"),
        ]
    )
    retrieval = FakeRetrievalClient()
    orchestrator = ToolOrchestrator(ollama, retrieval)

    reply = asyncio.run(
        orchestrator.run(messages=MESSAGES, identity=identity())
    )

    assert reply.response == "Synthèse finale"
    assert len(ollama.calls) == 3
    assert ollama.calls[0]["tools"] == TOOL_DEFINITIONS
    assert ollama.calls[1]["tools"] == TOOL_DEFINITIONS
    assert ollama.calls[2]["tools"] is None
    assert retrieval.calls == [
        ("animals_summary", TOKEN, None),
        ("donation_summary", TOKEN, None),
        ("pending_adoptions", TOKEN, 1),
        ("medical_summary", TOKEN, 2),
    ]


def test_total_tool_call_limit_rejects_extra_calls_before_execution(monkeypatch):
    monkeypatch.setattr(orchestrator_module, "MAX_TOOL_ROUNDS", 3)
    monkeypatch.setattr(orchestrator_module, "MAX_OLLAMA_CALLS", 4)
    ollama = FakeOllamaClient(
        [
            result(
                "",
                tool_calls=[
                    tool_call("get_animals_summary"),
                    tool_call("get_donations_summary"),
                ],
            ),
            result(
                "",
                tool_calls=[
                    tool_call("get_pending_adoptions"),
                    tool_call("get_medical_summary"),
                ],
            ),
            result(
                "",
                tool_calls=[
                    tool_call("get_animals_summary"),
                    tool_call("get_donations_summary"),
                ],
            ),
        ]
    )
    retrieval = FakeRetrievalClient()
    orchestrator = ToolOrchestrator(ollama, retrieval)

    with pytest.raises(ServiceError) as excinfo:
        asyncio.run(
            orchestrator.run(messages=MESSAGES, identity=identity())
        )

    assert excinfo.value.code == "assistant_tool_limit_exceeded"
    assert len(retrieval.calls) == 4
    assert len(ollama.calls) == 3


def test_final_no_tools_call_rejecting_tool_calls_is_invalid():
    ollama = FakeOllamaClient(
        [
            result(
                "",
                tool_calls=[tool_call("get_animals_summary")],
            ),
            result(
                "",
                tool_calls=[tool_call("get_donations_summary")],
            ),
            result(
                "",
                tool_calls=[tool_call("get_pending_adoptions")],
            ),
        ]
    )
    retrieval = FakeRetrievalClient()
    orchestrator = ToolOrchestrator(ollama, retrieval)

    with pytest.raises(ServiceError) as excinfo:
        asyncio.run(
            orchestrator.run(messages=MESSAGES, identity=identity())
        )

    assert excinfo.value.status_code == 502
    assert excinfo.value.code == "ollama_invalid_response"
    assert len(retrieval.calls) == 2
    assert len(ollama.calls) == 3


@pytest.mark.parametrize(
    "ollama_result",
    [
        result("   "),
        result(""),
    ],
)
def test_blank_final_content_without_tool_calls_is_invalid(ollama_result):
    ollama = FakeOllamaClient([ollama_result])
    retrieval = FakeRetrievalClient()
    orchestrator = ToolOrchestrator(ollama, retrieval)

    with pytest.raises(ServiceError) as excinfo:
        asyncio.run(
            orchestrator.run(messages=MESSAGES, identity=identity())
        )

    assert excinfo.value.status_code == 502
    assert excinfo.value.code == "ollama_invalid_response"


@pytest.mark.parametrize(
    "error",
    [
        RetrievalError(
            "retrieval_auth_failed",
            "The retrieval credential was rejected.",
            502,
        ),
        RetrievalError(
            "retrieval_forbidden",
            "The retrieval operation is not permitted.",
            502,
        ),
        RetrievalError(
            "retrieval_timeout",
            "The retrieval service timed out.",
            504,
        ),
        RetrievalError(
            "retrieval_unavailable",
            "The retrieval service is unavailable.",
            503,
        ),
        RetrievalError(
            "retrieval_invalid_response",
            "The retrieval service returned an invalid response.",
            502,
        ),
    ],
)
def test_retrieval_failures_fail_closed_without_final_ollama_call(error):
    ollama = FakeOllamaClient(
        [
            result(
                "",
                tool_calls=[tool_call("get_animals_summary")],
            )
        ]
    )
    retrieval = FakeRetrievalClient(error=error)
    orchestrator = ToolOrchestrator(ollama, retrieval)

    with pytest.raises(RetrievalError) as excinfo:
        asyncio.run(
            orchestrator.run(messages=MESSAGES, identity=identity())
        )

    assert excinfo.value is error
    assert excinfo.value.code == error.code
    assert excinfo.value.status_code == error.status_code
    assert len(ollama.calls) == 1
    assert TOKEN not in str(excinfo.value)
    assert TOKEN not in excinfo.value.detail


def test_oversized_retrieval_result_fails_closed():
    ollama = FakeOllamaClient(
        [
            result(
                "",
                tool_calls=[
                    tool_call("get_pending_adoptions", {"limit": 1})
                ],
            )
        ]
    )
    retrieval = FakeRetrievalClient()
    retrieval.pending_override = PendingAdoptions(
        pending_count=1,
        returned_count=1,
        items=[
            PendingAdoptionItem(
                id=1,
                animal_id=1,
                animal_name="x" * 20000,
                animal_species="CHAT",
                request_date="2026-12-01",
            )
        ],
    )
    orchestrator = ToolOrchestrator(ollama, retrieval)

    with pytest.raises(RetrievalError) as excinfo:
        asyncio.run(
            orchestrator.run(messages=MESSAGES, identity=identity())
        )

    assert excinfo.value.code == "retrieval_invalid_response"
    assert excinfo.value.status_code == 502
    assert len(ollama.calls) == 1


@pytest.mark.parametrize(
    "error,status,code",
    [
        (OllamaTimeoutError(), 504, "ollama_timeout"),
        (OllamaUnavailableError(), 503, "ollama_unavailable"),
        (OllamaModelNotFoundError("rafiq"), 404, "model_not_found"),
        (
            OllamaError(
                "Ollama returned an invalid response.",
                502,
                "ollama_invalid_response",
            ),
            502,
            "ollama_invalid_response",
        ),
    ],
)
def test_ollama_errors_are_preserved(error, status, code):
    ollama = FakeOllamaClient([error])
    retrieval = FakeRetrievalClient()
    orchestrator = ToolOrchestrator(ollama, retrieval)

    with pytest.raises(OllamaError) as excinfo:
        asyncio.run(
            orchestrator.run(messages=MESSAGES, identity=identity())
        )

    assert excinfo.value is error
    assert excinfo.value.status_code == status
    assert excinfo.value.code == code
    assert retrieval.calls == []
    assert TOKEN not in str(excinfo.value)


def test_ollama_error_after_tool_round_does_not_return_partial_answer():
    ollama = FakeOllamaClient(
        [
            result(
                "",
                tool_calls=[tool_call("get_animals_summary")],
            ),
            OllamaUnavailableError(),
        ]
    )
    retrieval = FakeRetrievalClient()
    orchestrator = ToolOrchestrator(ollama, retrieval)

    with pytest.raises(OllamaUnavailableError):
        asyncio.run(
            orchestrator.run(messages=MESSAGES, identity=identity())
        )

    assert len(retrieval.calls) == 1
    assert len(ollama.calls) == 2


def test_overall_deadline_cancels_slow_ollama_call():
    ollama = FakeOllamaClient(
        [("sleep", 1.0, result("Trop tard"))]
    )
    retrieval = FakeRetrievalClient()
    orchestrator = ToolOrchestrator(
        ollama,
        retrieval,
        deadline_seconds=0.05,
    )
    started = time.monotonic()

    with pytest.raises(ServiceError) as excinfo:
        asyncio.run(
            orchestrator.run(messages=MESSAGES, identity=identity())
        )

    assert excinfo.value.status_code == 504
    assert excinfo.value.code == "assistant_timeout"
    assert time.monotonic() - started < 0.5
    assert len(ollama.calls) == 1
    assert 0 < ollama.calls[0]["timeout_seconds"] <= 0.05
    assert retrieval.calls == []


def test_overall_deadline_cancels_slow_retrieval_call():
    ollama = FakeOllamaClient(
        [
            result(
                "",
                tool_calls=[tool_call("get_animals_summary")],
            )
        ]
    )
    retrieval = FakeRetrievalClient(delay=1.0)
    orchestrator = ToolOrchestrator(
        ollama,
        retrieval,
        deadline_seconds=0.05,
    )
    started = time.monotonic()

    with pytest.raises(ServiceError) as excinfo:
        asyncio.run(
            orchestrator.run(messages=MESSAGES, identity=identity())
        )

    assert excinfo.value.status_code == 504
    assert excinfo.value.code == "assistant_timeout"
    assert time.monotonic() - started < 0.5
    assert len(ollama.calls) == 1
    assert len(retrieval.calls) == 1


def test_remaining_deadline_is_respected_by_subsequent_calls():
    ollama = FakeOllamaClient(
        [
            (
                "sleep",
                0.05,
                result(
                    "",
                    tool_calls=[tool_call("get_animals_summary")],
                ),
            ),
            result("Réponse finale"),
        ]
    )
    retrieval = FakeRetrievalClient()
    orchestrator = ToolOrchestrator(
        ollama,
        retrieval,
        deadline_seconds=0.5,
    )

    reply = asyncio.run(
        orchestrator.run(messages=MESSAGES, identity=identity())
    )

    assert reply.response == "Réponse finale"
    first_timeout = ollama.calls[0]["timeout_seconds"]
    second_timeout = ollama.calls[1]["timeout_seconds"]
    assert 0 < second_timeout < first_timeout - 0.02
    assert second_timeout <= 0.5
