import asyncio
import json
from decimal import Decimal

import pytest
from ollama import Tool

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
from app.tools import (
    ALLOWED_TOOL_NAMES,
    DEFAULT_LIST_LIMIT,
    MAX_LIST_LIMIT,
    MAX_TOOL_RESULT_BYTES,
    TOOL_DEFINITIONS,
    TOOL_NAMES,
    InvalidToolArgumentsError,
    ToolResultError,
    UnknownToolError,
    execute_tool,
    tool_error_result,
    validate_tool_arguments,
)

TOKEN = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl"


class FakeRetrievalClient:
    def __init__(self, error=None):
        self.calls = []
        self.error = error
        self.animals = AnimalsSummary(
            total=3,
            by_status={"DISPONIBLE": 2, "ADOPTE": 1},
        )
        self.pending = PendingAdoptions(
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
        self.medical = MedicalSummary(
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
        self.donations = DonationSummary(
            total_donations=3,
            money_donations=2,
            in_kind_donations=1,
            total_money_amount=Decimal("125.50"),
        )

    def _record(self, method, token, limit=None):
        self.calls.append((method, token, limit))
        if self.error is not None:
            raise self.error

    async def animals_summary(self, retrieval_token):
        self._record("animals_summary", retrieval_token)
        return self.animals

    async def pending_adoptions(self, retrieval_token, limit=10):
        self._record("pending_adoptions", retrieval_token, limit)
        return self.pending

    async def medical_summary(self, retrieval_token, limit=10):
        self._record("medical_summary", retrieval_token, limit)
        return self.medical

    async def donation_summary(self, retrieval_token):
        self._record("donation_summary", retrieval_token)
        return self.donations


def identity(token=TOKEN):
    return RequestIdentity(
        personnel_id=1,
        role="PERSONNEL",
        retrieval_token=token,
        assertion_jti="jti",
    )


def test_exactly_four_fixed_tools_are_allowlisted():
    assert ALLOWED_TOOL_NAMES == {
        "get_animals_summary",
        "get_pending_adoptions",
        "get_medical_summary",
        "get_donations_summary",
    }
    assert TOOL_NAMES == (
        "get_animals_summary",
        "get_pending_adoptions",
        "get_medical_summary",
        "get_donations_summary",
    )
    assert len(TOOL_DEFINITIONS) == 4
    names = [
        item["function"]["name"] for item in TOOL_DEFINITIONS
    ]
    assert names == list(TOOL_NAMES)


def test_tool_definitions_are_valid_ollama_tools():
    for definition in TOOL_DEFINITIONS:
        assert definition["type"] == "function"
        Tool.model_validate(definition)
        parameters = definition["function"]["parameters"]
        assert parameters["type"] == "object"
        assert parameters["required"] == []
        assert parameters["additionalProperties"] is False


def test_only_limit_tools_expose_limit():
    for definition in TOOL_DEFINITIONS:
        function = definition["function"]
        properties = function["parameters"]["properties"]
        if function["name"] in (
            "get_pending_adoptions",
            "get_medical_summary",
        ):
            assert set(properties) == {"limit"}
            assert properties["limit"]["type"] == "integer"
        else:
            assert properties == {}


def test_tool_definitions_expose_no_sql_urls_credentials_or_writes():
    serialized = json.dumps(TOOL_DEFINITIONS).lower()
    forbidden = (
        "sql",
        "table",
        "database",
        "http://",
        "https://",
        "endpoint",
        "url",
        "token",
        "secret",
        "password",
        "credential",
        "insert ",
        "delete ",
        "update ",
        "drop ",
    )
    for value in forbidden:
        assert value not in serialized


@pytest.mark.parametrize(
    "name,arguments,expected",
    [
        ("get_animals_summary", {}, {}),
        ("get_donations_summary", {}, {}),
        ("get_pending_adoptions", {}, {"limit": DEFAULT_LIST_LIMIT}),
        ("get_pending_adoptions", {"limit": 1}, {"limit": 1}),
        ("get_pending_adoptions", {"limit": 20}, {"limit": 20}),
        ("get_medical_summary", {}, {"limit": DEFAULT_LIST_LIMIT}),
        ("get_medical_summary", {"limit": 7}, {"limit": 7}),
    ],
)
def test_valid_arguments_are_normalized(name, arguments, expected):
    assert validate_tool_arguments(name, arguments) == expected


@pytest.mark.parametrize(
    "arguments",
    [
        0,
        21,
        -1,
        True,
        False,
        1.0,
        1.5,
        "5",
        {"limit": None},
        {"limit": "5"},
        {"limit": []},
        {"limit": {}},
        {"limit": True},
        {"limit": 1.0},
        None,
        [],
        [5],
        {"limit": 5, "extra": 1},
        {"other": 5},
    ],
)
def test_invalid_limit_arguments_are_rejected_on_limit_tools(arguments):
    with pytest.raises(InvalidToolArgumentsError):
        validate_tool_arguments("get_pending_adoptions", arguments)


@pytest.mark.parametrize(
    "name,arguments",
    [
        ("get_animals_summary", {"limit": 5}),
        ("get_animals_summary", {"extra": 1}),
        ("get_animals_summary", {"retrieval_token": TOKEN}),
        ("get_donations_summary", {"limit": 5}),
        ("get_donations_summary", {"extra": 1}),
        ("get_pending_adoptions", {"limit": 5, "extra": 1}),
        ("get_medical_summary", {"limit": 5, "extra": 1}),
        ("get_pending_adoptions", {"limit": 0}),
        ("get_medical_summary", {"limit": 21}),
        ("get_pending_adoptions", {"limit": True}),
        ("get_medical_summary", {"limit": 2.0}),
    ],
)
def test_invalid_arguments_are_rejected(name, arguments):
    with pytest.raises(InvalidToolArgumentsError):
        validate_tool_arguments(name, arguments)


@pytest.mark.parametrize("arguments", [None, "bad", 3, True, [], [1]])
def test_tool_arguments_must_be_an_object(arguments):
    with pytest.raises(InvalidToolArgumentsError):
        validate_tool_arguments("get_animals_summary", arguments)


def test_unknown_tool_is_rejected_before_argument_validation():
    with pytest.raises(UnknownToolError):
        validate_tool_arguments("drop_table", {})
    with pytest.raises(UnknownToolError):
        validate_tool_arguments("drop_table", "not-an-object")


def test_oversized_arguments_are_rejected():
    with pytest.raises(InvalidToolArgumentsError):
        validate_tool_arguments(
            "get_pending_adoptions",
            {"limit": 1, "pad": "x" * 1100},
        )


def test_unknown_and_invalid_tool_errors_are_safe_json():
    assert json.loads(tool_error_result("unknown_tool")) == {
        "ok": False,
        "error": "unknown_tool",
    }
    assert json.loads(tool_error_result("invalid_arguments")) == {
        "ok": False,
        "error": "invalid_arguments",
    }
    assert json.loads(tool_error_result("anything")) == {
        "ok": False,
        "error": "invalid_arguments",
    }


def test_dispatch_calls_the_fixed_retrieval_methods_with_the_identity_token():
    fake = FakeRetrievalClient()
    identity_value = identity()

    animals_raw = asyncio.run(
        execute_tool(
            "get_animals_summary",
            {},
            identity_value,
            fake,
        )
    )
    pending_raw = asyncio.run(
        execute_tool(
            "get_pending_adoptions",
            {"limit": 5},
            identity_value,
            fake,
        )
    )
    medical_raw = asyncio.run(
        execute_tool(
            "get_medical_summary",
            {},
            identity_value,
            fake,
        )
    )
    donations_raw = asyncio.run(
        execute_tool(
            "get_donations_summary",
            {},
            identity_value,
            fake,
        )
    )

    assert fake.calls == [
        ("animals_summary", TOKEN, None),
        ("pending_adoptions", TOKEN, 5),
        ("medical_summary", TOKEN, 10),
        ("donation_summary", TOKEN, None),
    ]

    animals = json.loads(animals_raw)
    assert animals == {
        "ok": True,
        "data": {
            "total": 3,
            "byStatus": {"DISPONIBLE": 2, "ADOPTE": 1},
        },
    }
    pending = json.loads(pending_raw)
    assert pending == {
        "ok": True,
        "data": {
            "pendingCount": 2,
            "returnedCount": 1,
            "items": [
                {
                    "id": 9,
                    "animalId": 3,
                    "animalName": "Milo",
                    "animalSpecies": "CHAT",
                    "requestDate": "2026-12-01",
                }
            ],
        },
    }
    medical = json.loads(medical_raw)
    assert medical == {
        "ok": True,
        "data": {
            "totalCases": 4,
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
    }
    donations = json.loads(donations_raw)
    assert donations == {
        "ok": True,
        "data": {
            "totalDonations": 3,
            "moneyDonations": 2,
            "inKindDonations": 1,
            "totalMoneyAmount": "125.50",
        },
    }
    assert isinstance(donations["data"]["totalMoneyAmount"], str)
    for content in (animals_raw, pending_raw, medical_raw, donations_raw):
        assert TOKEN not in content
        assert len(content.encode("utf-8")) <= MAX_TOOL_RESULT_BYTES


def test_decimal_precision_is_preserved_as_a_string():
    fake = FakeRetrievalClient()
    fake.donations = DonationSummary(
        total_donations=1,
        money_donations=1,
        in_kind_donations=0,
        total_money_amount=Decimal("12345678901234567890.123456"),
    )

    content = asyncio.run(
        execute_tool(
            "get_donations_summary",
            {},
            identity(),
            fake,
        )
    )

    assert json.loads(content)["data"]["totalMoneyAmount"] == (
        "12345678901234567890.123456"
    )


def test_unknown_and_invalid_arguments_never_invoke_retrieval():
    fake = FakeRetrievalClient()
    identity_value = identity()

    with pytest.raises(UnknownToolError):
        asyncio.run(
            execute_tool("unknown_tool", {}, identity_value, fake)
        )
    for name, arguments in (
        ("get_animals_summary", {"limit": 5}),
        ("get_pending_adoptions", {"limit": 0}),
        ("get_pending_adoptions", "bad"),
        ("get_medical_summary", {"limit": 21}),
        ("get_donations_summary", {"extra": 1}),
    ):
        with pytest.raises(InvalidToolArgumentsError):
            asyncio.run(
                execute_tool(name, arguments, identity_value, fake)
            )

    assert fake.calls == []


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
def test_retrieval_errors_propagate_without_the_token(error):
    fake = FakeRetrievalClient(error=error)

    with pytest.raises(RetrievalError) as excinfo:
        asyncio.run(
            execute_tool(
                "get_animals_summary",
                {},
                identity(),
                fake,
            )
        )

    assert excinfo.value is error
    assert excinfo.value.code == error.code
    assert excinfo.value.status_code == error.status_code
    assert TOKEN not in str(excinfo.value)
    assert TOKEN not in excinfo.value.detail


def test_oversized_tool_result_fails_closed():
    fake = FakeRetrievalClient()
    fake.pending = PendingAdoptions(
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

    with pytest.raises(ToolResultError):
        asyncio.run(
            execute_tool(
                "get_pending_adoptions",
                {"limit": 1},
                identity(),
                fake,
            )
        )
