from __future__ import annotations

import re
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation
from urllib.parse import urlsplit

import httpx

RETRIEVAL_HEADER = "X-Rafiq-Retrieval-Token"
MAX_TOKEN_CHARS = 4096
_TOKEN_PATTERN = re.compile(r"[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+")


class RetrievalError(Exception):
    """A stable failure from the internal Java retrieval API.

    The message never contains the retrieval token or retrieved data.
    """

    def __init__(self, code: str, detail: str, status_code: int):
        super().__init__(detail)
        self.code = code
        self.detail = detail
        self.status_code = status_code


@dataclass(frozen=True)
class AnimalsSummary:
    total: int
    by_status: dict[str, int]


@dataclass(frozen=True)
class PendingAdoptionItem:
    id: int
    animal_id: int
    animal_name: str | None
    animal_species: str | None
    request_date: str | None


@dataclass(frozen=True)
class PendingAdoptions:
    pending_count: int
    returned_count: int
    items: list[PendingAdoptionItem]


@dataclass(frozen=True)
class MedicalCaseItem:
    animal_id: int
    animal_name: str | None
    treatments: str | None
    allergies: str | None
    sterilised: bool | None


@dataclass(frozen=True)
class MedicalSummary:
    total_cases: int
    with_active_treatment: int
    with_allergies: int
    sterilised: int
    items: list[MedicalCaseItem]


@dataclass(frozen=True)
class DonationSummary:
    total_donations: int
    money_donations: int
    in_kind_donations: int
    total_money_amount: Decimal


class RetrievalClient:
    """Small client for Java's fixed internal read-only retrieval endpoints.

    The model never chooses a URL: only the methods below exist, and each one
    targets a hard-coded path. The client holds no database credentials and
    never logs the retrieval token or the returned data.
    """

    ANIMALS_SUMMARY_PATH = "/internal/assistant/animals/summary"
    PENDING_ADOPTIONS_PATH = "/internal/assistant/adoptions/pending"
    MEDICAL_SUMMARY_PATH = "/internal/assistant/medical/summary"
    DONATIONS_SUMMARY_PATH = "/internal/assistant/donations/summary"

    def __init__(
        self,
        base_url: str,
        connect_timeout_seconds: float,
        timeout_seconds: float,
        *,
        transport: httpx.AsyncBaseTransport | None = None,
    ):
        self._base_url = _validate_base_url(base_url)
        if connect_timeout_seconds <= 0 or timeout_seconds <= 0:
            raise ValueError("Retrieval timeouts must be positive.")
        self._connect_timeout_seconds = connect_timeout_seconds
        self._timeout_seconds = timeout_seconds
        self._transport = transport

    async def animals_summary(self, retrieval_token: str) -> AnimalsSummary:
        payload = await self._get_json(self.ANIMALS_SUMMARY_PATH, retrieval_token)
        return _parse_animals(payload)

    async def pending_adoptions(
        self, retrieval_token: str, limit: int = 10
    ) -> PendingAdoptions:
        payload = await self._get_json(
            self.PENDING_ADOPTIONS_PATH,
            retrieval_token,
            params={"limit": _clamp_limit(limit)},
        )
        return _parse_pending(payload)

    async def medical_summary(
        self, retrieval_token: str, limit: int = 10
    ) -> MedicalSummary:
        payload = await self._get_json(
            self.MEDICAL_SUMMARY_PATH,
            retrieval_token,
            params={"limit": _clamp_limit(limit)},
        )
        return _parse_medical(payload)

    async def donation_summary(self, retrieval_token: str) -> DonationSummary:
        payload = await self._get_json(self.DONATIONS_SUMMARY_PATH, retrieval_token)
        return _parse_donations(payload)

    async def _get_json(
        self,
        path: str,
        retrieval_token: str,
        *,
        params: dict[str, int] | None = None,
    ) -> dict:
        token = _validated_token(retrieval_token)
        timeout = httpx.Timeout(
            self._timeout_seconds, connect=self._connect_timeout_seconds
        )
        try:
            async with httpx.AsyncClient(
                base_url=self._base_url,
                timeout=timeout,
                transport=self._transport,
            ) as client:
                response = await client.get(
                    path,
                    params=params,
                    headers={
                        RETRIEVAL_HEADER: token,
                        "Accept": "application/json",
                    },
                )
        except httpx.ConnectTimeout as exc:
            raise RetrievalError(
                "retrieval_unavailable",
                "The retrieval service is unavailable.",
                503,
            ) from exc
        except httpx.TimeoutException as exc:
            raise RetrievalError(
                "retrieval_timeout",
                "The retrieval service timed out.",
                504,
            ) from exc
        except httpx.HTTPError as exc:
            raise RetrievalError(
                "retrieval_unavailable",
                "The retrieval service is unavailable.",
                503,
            ) from exc

        if response.status_code == 401:
            raise RetrievalError(
                "retrieval_auth_failed",
                "The retrieval credential was rejected.",
                502,
            )
        if response.status_code == 403:
            raise RetrievalError(
                "retrieval_forbidden",
                "The retrieval operation is not permitted.",
                502,
            )
        if response.status_code >= 500:
            raise RetrievalError(
                "retrieval_unavailable",
                "The retrieval service is unavailable.",
                503,
            )
        if response.status_code != 200:
            raise RetrievalError(
                "retrieval_request_failed",
                "The retrieval request failed.",
                502,
            )

        try:
            payload = response.json()
        except ValueError as exc:
            raise _invalid_response() from exc
        if not isinstance(payload, dict):
            raise _invalid_response()
        return payload


def _validate_base_url(base_url: str) -> str:
    if not base_url or not base_url.strip():
        raise ValueError("The internal Java URL is required.")
    value = base_url.strip().rstrip("/")
    try:
        parsed = urlsplit(value)
    except ValueError as exc:
        raise ValueError("The internal Java URL is invalid.") from exc
    if (
        parsed.scheme not in ("http", "https")
        or not parsed.hostname
        or parsed.username is not None
        or parsed.password is not None
        or parsed.path not in ("", "/")
        or parsed.query
        or parsed.fragment
    ):
        raise ValueError("The internal Java URL is invalid.")
    return value


def _validated_token(retrieval_token: str) -> str:
    token = (retrieval_token or "").strip()
    if (
        not token
        or len(token) > MAX_TOKEN_CHARS
        or not _TOKEN_PATTERN.fullmatch(token)
    ):
        raise RetrievalError(
            "retrieval_auth_failed",
            "The retrieval credential is missing or invalid.",
            502,
        )
    return token


def _clamp_limit(limit: int) -> int:
    if isinstance(limit, bool) or not isinstance(limit, int) or limit < 1:
        return 10
    return min(limit, 20)


def _invalid_response() -> RetrievalError:
    return RetrievalError(
        "retrieval_invalid_response",
        "The retrieval service returned an invalid response.",
        502,
    )


def _require_int(payload: dict, key: str, *, minimum: int = 0) -> int:
    value = payload.get(key)
    if isinstance(value, bool) or not isinstance(value, int) or value < minimum:
        raise _invalid_response()
    return value


def _optional_str(payload: dict, key: str) -> str | None:
    value = payload.get(key)
    if value is not None and not isinstance(value, str):
        raise _invalid_response()
    return value


def _optional_bool(payload: dict, key: str) -> bool | None:
    value = payload.get(key)
    if value is not None and not isinstance(value, bool):
        raise _invalid_response()
    return value


def _require_list(payload: dict, key: str) -> list:
    value = payload.get(key)
    if not isinstance(value, list):
        raise _invalid_response()
    return value


def _parse_animals(payload: dict) -> AnimalsSummary:
    total = _require_int(payload, "total")
    raw = payload.get("byStatus")
    if not isinstance(raw, dict):
        raise _invalid_response()
    by_status: dict[str, int] = {}
    for status, count in raw.items():
        if (
            not isinstance(status, str)
            or not status
            or isinstance(count, bool)
            or not isinstance(count, int)
            or count < 0
        ):
            raise _invalid_response()
        by_status[status] = count
    return AnimalsSummary(total=total, by_status=by_status)


def _parse_pending(payload: dict) -> PendingAdoptions:
    pending_count = _require_int(payload, "pendingCount")
    returned_count = _require_int(payload, "returnedCount")
    items: list[PendingAdoptionItem] = []
    for raw in _require_list(payload, "items"):
        if not isinstance(raw, dict):
            raise _invalid_response()
        items.append(
            PendingAdoptionItem(
                id=_require_int(raw, "id"),
                animal_id=_require_int(raw, "animalId"),
                animal_name=_optional_str(raw, "animalName"),
                animal_species=_optional_str(raw, "animalSpecies"),
                request_date=_optional_str(raw, "requestDate"),
            )
        )
    return PendingAdoptions(
        pending_count=pending_count,
        returned_count=returned_count,
        items=items,
    )


def _parse_medical(payload: dict) -> MedicalSummary:
    total_cases = _require_int(payload, "totalCases")
    active = _require_int(payload, "withActiveTreatment")
    allergies = _require_int(payload, "withAllergies")
    sterilised = _require_int(payload, "sterilised")
    items: list[MedicalCaseItem] = []
    for raw in _require_list(payload, "items"):
        if not isinstance(raw, dict):
            raise _invalid_response()
        items.append(
            MedicalCaseItem(
                animal_id=_require_int(raw, "animalId"),
                animal_name=_optional_str(raw, "animalName"),
                treatments=_optional_str(raw, "treatments"),
                allergies=_optional_str(raw, "allergies"),
                sterilised=_optional_bool(raw, "sterilised"),
            )
        )
    return MedicalSummary(
        total_cases=total_cases,
        with_active_treatment=active,
        with_allergies=allergies,
        sterilised=sterilised,
        items=items,
    )


def _parse_donations(payload: dict) -> DonationSummary:
    total_donations = _require_int(payload, "totalDonations")
    money = _require_int(payload, "moneyDonations")
    in_kind = _require_int(payload, "inKindDonations")
    raw_amount = payload.get("totalMoneyAmount")
    if isinstance(raw_amount, bool) or not isinstance(raw_amount, (int, float, str)):
        raise _invalid_response()
    try:
        amount = Decimal(str(raw_amount))
    except InvalidOperation as exc:
        raise _invalid_response() from exc
    if not amount.is_finite() or amount < 0:
        raise _invalid_response()
    return DonationSummary(
        total_donations=total_donations,
        money_donations=money,
        in_kind_donations=in_kind,
        total_money_amount=amount,
    )
