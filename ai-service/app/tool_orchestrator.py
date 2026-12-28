from __future__ import annotations

import asyncio
import time
from dataclasses import dataclass
from typing import Any

from app.errors import ServiceError
from app.ollama_client import OllamaChatResult
from app.request_context import RequestIdentity
from app.retrieval_client import RetrievalClient, RetrievalError
from app.tools import (
    InvalidToolArgumentsError,
    TOOL_DEFINITIONS,
    ToolResultError,
    UnknownToolError,
    execute_tool,
    tool_error_result,
)

MAX_TOOL_ROUNDS = 2
MAX_TOOL_CALLS_PER_ROUND = 2
MAX_TOTAL_TOOL_CALLS = 4
MAX_OLLAMA_CALLS = 3
ORCHESTRATION_DEADLINE_SECONDS = 170.0


@dataclass(frozen=True)
class OrchestrationResult:
    response: str
    model: str


class ToolOrchestrator:
    """Bounded, read-only tool-calling loop around Ollama."""

    def __init__(
        self,
        ollama_client: Any,
        retrieval_client: RetrievalClient,
        deadline_seconds: float = ORCHESTRATION_DEADLINE_SECONDS,
    ):
        if deadline_seconds <= 0:
            raise ValueError("The orchestration deadline must be positive.")
        self._ollama_client = ollama_client
        self._retrieval_client = retrieval_client
        self._deadline_seconds = deadline_seconds

    async def run(
        self,
        *,
        messages: list[dict],
        identity: RequestIdentity,
    ) -> OrchestrationResult:
        conversation = [dict(message) for message in messages]
        deadline = time.monotonic() + self._deadline_seconds
        tool_rounds = 0
        total_tool_calls = 0
        ollama_calls = 0

        while True:
            if ollama_calls >= MAX_OLLAMA_CALLS:
                raise self._limit_error()
            tools = (
                TOOL_DEFINITIONS
                if tool_rounds < MAX_TOOL_ROUNDS
                else None
            )
            ollama_calls += 1
            result = await self._call_ollama(
                messages=conversation,
                tools=tools,
                deadline=deadline,
            )

            if tools is None:
                if result.tool_calls:
                    raise self._invalid_response()
                return self._final_result(result)

            if not result.tool_calls:
                return self._final_result(result)

            calls = result.tool_calls
            if (
                len(calls) > MAX_TOOL_CALLS_PER_ROUND
                or total_tool_calls + len(calls) > MAX_TOTAL_TOOL_CALLS
            ):
                raise self._limit_error()

            conversation.append(self._assistant_tool_message(result))
            for call in calls:
                total_tool_calls += 1
                content = await self._execute_call(
                    name=call.name,
                    arguments=call.arguments,
                    identity=identity,
                    deadline=deadline,
                )
                conversation.append(
                    {
                        "role": "tool",
                        "content": content,
                        "tool_name": call.name,
                    }
                )
            tool_rounds += 1

    async def _call_ollama(
        self,
        *,
        messages: list[dict],
        tools: tuple[dict, ...] | None,
        deadline: float,
    ) -> OllamaChatResult:
        remaining = self._remaining(deadline)
        try:
            return await asyncio.wait_for(
                self._ollama_client.chat(
                    messages=messages,
                    tools=tools,
                    timeout_seconds=remaining,
                ),
                timeout=remaining,
            )
        except (asyncio.TimeoutError, TimeoutError) as exc:
            raise self._deadline_error() from exc

    async def _execute_call(
        self,
        *,
        name: str,
        arguments: dict[str, Any],
        identity: RequestIdentity,
        deadline: float,
    ) -> str:
        remaining = self._remaining(deadline)
        try:
            return await asyncio.wait_for(
                execute_tool(
                    name,
                    arguments,
                    identity,
                    self._retrieval_client,
                ),
                timeout=remaining,
            )
        except UnknownToolError:
            return tool_error_result("unknown_tool")
        except InvalidToolArgumentsError:
            return tool_error_result("invalid_arguments")
        except ToolResultError as exc:
            raise RetrievalError(
                "retrieval_invalid_response",
                "The retrieval service returned an invalid response.",
                502,
            ) from exc
        except (asyncio.TimeoutError, TimeoutError) as exc:
            raise self._deadline_error() from exc

    @staticmethod
    def _assistant_tool_message(result: OllamaChatResult) -> dict[str, Any]:
        return {
            "role": "assistant",
            "content": result.content,
            "tool_calls": [
                {
                    "function": {
                        "name": call.name,
                        "arguments": dict(call.arguments),
                    }
                }
                for call in result.tool_calls
            ],
        }

    @staticmethod
    def _final_result(result: OllamaChatResult) -> OrchestrationResult:
        content = result.content.strip()
        if not content:
            raise ToolOrchestrator._invalid_response()
        return OrchestrationResult(response=content, model=result.model)

    def _remaining(self, deadline: float) -> float:
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise self._deadline_error()
        return remaining

    @staticmethod
    def _invalid_response() -> ServiceError:
        return ServiceError(
            502,
            "ollama_invalid_response",
            "Ollama returned an invalid response.",
        )

    @staticmethod
    def _limit_error() -> ServiceError:
        return ServiceError(
            503,
            "assistant_tool_limit_exceeded",
            "The assistant exceeded the allowed tool calls.",
        )

    @staticmethod
    def _deadline_error() -> ServiceError:
        return ServiceError(
            504,
            "assistant_timeout",
            "The assistant request timed out.",
        )
