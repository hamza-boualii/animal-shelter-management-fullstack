from __future__ import annotations

import json
from collections.abc import Awaitable, Callable
from typing import Any

from app.request_context import RequestIdentity
from app.retrieval_client import RetrievalClient

DEFAULT_LIST_LIMIT = 10
MAX_LIST_LIMIT = 20
MAX_TOOL_ARGUMENT_BYTES = 1024
MAX_TOOL_RESULT_BYTES = 16 * 1024

TOOL_NAMES = (
    "get_animals_summary",
    "get_pending_adoptions",
    "get_medical_summary",
    "get_donations_summary",
)
ALLOWED_TOOL_NAMES = frozenset(TOOL_NAMES)
_LIMIT_TOOLS = frozenset({"get_pending_adoptions", "get_medical_summary"})

TOOL_DEFINITIONS: tuple[dict[str, Any], ...] = (
    {
        "type": "function",
        "function": {
            "name": "get_animals_summary",
            "description": (
                "Read-only shelter animal statistics: total animals and counts "
                "grouped by current status."
            ),
            "parameters": {
                "type": "object",
                "properties": {},
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_pending_adoptions",
            "description": (
                "Read-only count and bounded list of pending adoption requests, "
                "without adopter personal data. Use limit from 1 to 20; default 10."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "limit": {
                        "type": "integer",
                        "description": (
                            "Maximum number of pending requests to return, "
                            "from 1 to 20 (default 10)."
                        ),
                    }
                },
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_medical_summary",
            "description": (
                "Read-only aggregate medical statistics and bounded summaries of "
                "animals with active treatment or allergies. Use limit from 1 "
                "to 20; default 10."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "limit": {
                        "type": "integer",
                        "description": (
                            "Maximum number of medical case summaries to return, "
                            "from 1 to 20 (default 10)."
                        ),
                    }
                },
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_donations_summary",
            "description": (
                "Read-only aggregate donation statistics: total donations, "
                "number of money and in-kind donations, and total money amount. "
                "No donor personal data."
            ),
            "parameters": {
                "type": "object",
                "properties": {},
                "required": [],
                "additionalProperties": False,
            },
        },
    },
)


class ToolArgumentError(Exception):
    """A safe tool argument error that may be shown to the model."""

    code = "invalid_arguments"

    def __init__(self) -> None:
        super().__init__(self.code)


class UnknownToolError(ToolArgumentError):
    code = "unknown_tool"


class InvalidToolArgumentsError(ToolArgumentError):
    code = "invalid_arguments"


class ToolResultError(Exception):
    """A retrieval result that could not be serialized safely."""


def validate_tool_arguments(name: str, arguments: object) -> dict[str, int]:
    """Validate model-supplied arguments against the fixed tool allowlist.

    The installed Ollama client strips some JSON Schema keywords, so these
    checks are authoritative. Invalid input never reaches RetrievalClient.
    """
    if name not in ALLOWED_TOOL_NAMES:
        raise UnknownToolError()
    if not isinstance(arguments, dict):
        raise InvalidToolArgumentsError()
    if any(not isinstance(key, str) for key in arguments):
        raise InvalidToolArgumentsError()

    try:
        encoded = json.dumps(
            arguments,
            ensure_ascii=False,
            separators=(",", ":"),
            allow_nan=False,
        ).encode("utf-8")
    except (TypeError, ValueError) as exc:
        raise InvalidToolArgumentsError() from exc
    if len(encoded) > MAX_TOOL_ARGUMENT_BYTES:
        raise InvalidToolArgumentsError()

    if "limit" not in arguments:
        if arguments:
            raise InvalidToolArgumentsError()
        if name in _LIMIT_TOOLS:
            return {"limit": DEFAULT_LIST_LIMIT}
        return {}

    if name not in _LIMIT_TOOLS:
        raise InvalidToolArgumentsError()
    if set(arguments) != {"limit"}:
        raise InvalidToolArgumentsError()

    limit = arguments["limit"]
    if type(limit) is not int:
        raise InvalidToolArgumentsError()
    if limit < 1 or limit > MAX_LIST_LIMIT:
        raise InvalidToolArgumentsError()
    return {"limit": limit}


def tool_error_result(code: str) -> str:
    """Return a narrow, safe tool error payload for unknown/invalid calls."""
    if code not in ("unknown_tool", "invalid_arguments"):
        code = "invalid_arguments"
    return _serialize_tool_payload({"ok": False, "error": code})


async def execute_tool(
    name: str,
    arguments: object,
    identity: RequestIdentity,
    retrieval_client: RetrievalClient,
) -> str:
    """Validate and execute one fixed read-only tool.

    The retrieval token comes only from the verified server-side identity.
    The dispatch table is a literal allowlist; model input never chooses a URL,
    endpoint, HTTP method, or scope.
    """
    validated = validate_tool_arguments(name, arguments)
    handler = _DISPATCH.get(name)
    if handler is None:
        raise UnknownToolError()
    payload = await handler(
        identity.retrieval_token,
        retrieval_client,
        validated,
    )
    return _serialize_tool_payload(payload)


ToolHandler = Callable[
    [str, RetrievalClient, dict[str, int]],
    Awaitable[dict[str, Any]],
]


async def _animals_summary(
    token: str,
    retrieval_client: RetrievalClient,
    args: dict[str, int],
) -> dict[str, Any]:
    summary = await retrieval_client.animals_summary(token)
    return {
        "ok": True,
        "data": {
            "total": summary.total,
            "byStatus": dict(summary.by_status),
        },
    }


async def _pending_adoptions(
    token: str,
    retrieval_client: RetrievalClient,
    args: dict[str, int],
) -> dict[str, Any]:
    summary = await retrieval_client.pending_adoptions(
        token,
        limit=args["limit"],
    )
    return {
        "ok": True,
        "data": {
            "pendingCount": summary.pending_count,
            "returnedCount": summary.returned_count,
            "items": [
                {
                    "id": item.id,
                    "animalId": item.animal_id,
                    "animalName": item.animal_name,
                    "animalSpecies": item.animal_species,
                    "requestDate": item.request_date,
                }
                for item in summary.items
            ],
        },
    }


async def _medical_summary(
    token: str,
    retrieval_client: RetrievalClient,
    args: dict[str, int],
) -> dict[str, Any]:
    summary = await retrieval_client.medical_summary(
        token,
        limit=args["limit"],
    )
    return {
        "ok": True,
        "data": {
            "totalCases": summary.total_cases,
            "withActiveTreatment": summary.with_active_treatment,
            "withAllergies": summary.with_allergies,
            "sterilised": summary.sterilised,
            "items": [
                {
                    "animalId": item.animal_id,
                    "animalName": item.animal_name,
                    "treatments": item.treatments,
                    "allergies": item.allergies,
                    "sterilised": item.sterilised,
                }
                for item in summary.items
            ],
        },
    }


async def _donations_summary(
    token: str,
    retrieval_client: RetrievalClient,
    args: dict[str, int],
) -> dict[str, Any]:
    summary = await retrieval_client.donation_summary(token)
    return {
        "ok": True,
        "data": {
            "totalDonations": summary.total_donations,
            "moneyDonations": summary.money_donations,
            "inKindDonations": summary.in_kind_donations,
            "totalMoneyAmount": format(summary.total_money_amount, "f"),
        },
    }


_DISPATCH: dict[str, ToolHandler] = {
    "get_animals_summary": _animals_summary,
    "get_pending_adoptions": _pending_adoptions,
    "get_medical_summary": _medical_summary,
    "get_donations_summary": _donations_summary,
}


def _serialize_tool_payload(payload: dict[str, Any]) -> str:
    try:
        content = json.dumps(
            payload,
            ensure_ascii=False,
            separators=(",", ":"),
            allow_nan=False,
        )
    except (TypeError, ValueError) as exc:
        raise ToolResultError("The tool result could not be serialized.") from exc
    if len(content.encode("utf-8")) > MAX_TOOL_RESULT_BYTES:
        raise ToolResultError("The tool result exceeds the allowed size.")
    return content
