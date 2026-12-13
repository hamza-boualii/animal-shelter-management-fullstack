import base64
import hashlib
import hmac
import math
import threading
import time
from dataclasses import dataclass
from typing import Callable

import jwt
from jwt import PyJWTError

MAX_ASSERTION_TTL_SECONDS = 120
MAX_JTI_LENGTH = 128
MAX_SUBJECT_LENGTH = 20


class InvalidAssertionError(Exception):
    """Raised when an internal service assertion cannot be trusted."""


class ReplayCacheFullError(Exception):
    """Raised when the replay cache cannot accept an unexpired entry."""


class ReplayCache:
    """Bounded, expiring, in-memory JWT replay cache.

    The check-and-insert operation is protected by a single lock so two
    concurrent requests carrying the same ``jti`` cannot both be accepted.

    This cache is intentionally process-local. It resets on restart and does
    not protect multiple uvicorn workers or multiple service instances.
    """

    def __init__(
        self,
        max_entries: int,
        clock: Callable[[], float] = time.time,
    ):
        if max_entries < 1:
            raise ValueError("max_entries must be at least 1")
        self._max_entries = max_entries
        self._clock = clock
        self._lock = threading.Lock()
        self._entries: dict[str, float] = {}

    def check_and_insert(self, jti: str, expires_at: float) -> bool:
        with self._lock:
            now = self._clock()
            self._purge_expired(now)
            if jti in self._entries:
                return False
            if len(self._entries) >= self._max_entries:
                raise ReplayCacheFullError
            self._entries[jti] = expires_at
            return True

    def _purge_expired(self, now: float) -> None:
        expired = [
            key for key, expires_at in self._entries.items() if expires_at <= now
        ]
        for key in expired:
            del self._entries[key]

    @property
    def size(self) -> int:
        with self._lock:
            return len(self._entries)


@dataclass(frozen=True)
class AssertionClaims:
    personnel_id: int
    role: str
    jti: str
    issued_at: float
    expires_at: float


class AssertionVerifier:
    """Verifies HS256 assertions minted by the Java backend."""

    def __init__(
        self,
        secret: bytes,
        issuer: str,
        audience: str,
        leeway_seconds: float = 5.0,
        max_ttl_seconds: int = MAX_ASSERTION_TTL_SECONDS,
        replay_cache: ReplayCache | None = None,
        clock: Callable[[], float] = time.time,
    ):
        if len(secret) < 32:
            raise ValueError("The assertion secret must be at least 32 bytes.")
        if max_ttl_seconds <= 0:
            raise ValueError("max_ttl_seconds must be positive")
        self._secret = secret
        self._issuer = issuer
        self._audience = audience
        self._leeway = leeway_seconds
        self._max_ttl_seconds = max_ttl_seconds
        self._clock = clock
        self._replay_cache = replay_cache or ReplayCache(4096, clock=clock)

    @property
    def replay_cache(self) -> ReplayCache:
        return self._replay_cache

    def verify(
        self, assertion: str | None, raw_body: bytes
    ) -> AssertionClaims:
        token = (assertion or "").strip()
        if not token:
            raise InvalidAssertionError

        try:
            header = jwt.get_unverified_header(token)
        except PyJWTError as exc:
            raise InvalidAssertionError from exc

        if header.get("alg") != "HS256":
            raise InvalidAssertionError
        if header.get("typ") not in (None, "JWT"):
            raise InvalidAssertionError

        try:
            claims = jwt.decode(
                token,
                self._secret,
                algorithms=["HS256"],
                audience=self._audience,
                issuer=self._issuer,
                leeway=self._leeway,
                options={
                    "require": [
                        "iss",
                        "aud",
                        "sub",
                        "role",
                        "iat",
                        "exp",
                        "jti",
                        "req",
                    ]
                },
            )
        except PyJWTError as exc:
            raise InvalidAssertionError from exc

        now = self._clock()
        issued_at = _number(claims.get("iat"))
        expires_at = _number(claims.get("exp"))
        if issued_at is None or expires_at is None:
            raise InvalidAssertionError
        if expires_at <= now - self._leeway:
            raise InvalidAssertionError
        if issued_at > now + self._leeway:
            raise InvalidAssertionError
        ttl = expires_at - issued_at
        if ttl <= 0 or ttl > self._max_ttl_seconds:
            raise InvalidAssertionError

        if claims.get("role") != "PERSONNEL":
            raise InvalidAssertionError

        subject = claims.get("sub")
        if (
            not isinstance(subject, str)
            or not subject.isdigit()
            or len(subject) > MAX_SUBJECT_LENGTH
            or int(subject) <= 0
        ):
            raise InvalidAssertionError

        jti = claims.get("jti")
        if (
            not isinstance(jti, str)
            or not jti
            or len(jti) > MAX_JTI_LENGTH
        ):
            raise InvalidAssertionError

        request_digest = claims.get("req")
        if not isinstance(request_digest, str) or not request_digest:
            raise InvalidAssertionError
        expected_digest = _body_digest(raw_body)
        if not hmac.compare_digest(request_digest, expected_digest):
            raise InvalidAssertionError

        inserted = self._replay_cache.check_and_insert(
            jti, expires_at + self._leeway
        )
        if not inserted:
            raise InvalidAssertionError

        return AssertionClaims(
            personnel_id=int(subject),
            role="PERSONNEL",
            jti=jti,
            issued_at=issued_at,
            expires_at=expires_at,
        )


def _number(value: object) -> float | None:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    if not math.isfinite(value):
        return None
    return float(value)


def _body_digest(raw_body: bytes) -> str:
    digest = hashlib.sha256(raw_body).digest()
    return base64.urlsafe_b64encode(digest).rstrip(b"=").decode("ascii")
