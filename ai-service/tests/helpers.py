import base64
import hashlib
import json
import os
import time

import jwt


def b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def json_bytes(payload: object) -> bytes:
    return json.dumps(
        payload,
        ensure_ascii=False,
        separators=(",", ":"),
    ).encode("utf-8")


def make_assertion(
    secret: bytes,
    body: bytes,
    *,
    issuer: str = "rafiq-java",
    audience: str = "rafiq-ai-service",
    subject: str = "1",
    role: str = "PERSONNEL",
    ttl: int = 60,
    issued_at: int | None = None,
    jti: str | None = None,
    body_for_hash: bytes | None = None,
    request_digest: str | None = None,
    omit: set[str] | None = None,
    extra: dict | None = None,
    algorithm: str = "HS256",
) -> str:
    now = int(time.time()) if issued_at is None else issued_at
    digest_source = body if body_for_hash is None else body_for_hash
    claims = {
        "iss": issuer,
        "aud": audience,
        "sub": subject,
        "role": role,
        "iat": now,
        "exp": now + ttl,
        "jti": jti or b64url(os.urandom(16)),
        "req": request_digest
        if request_digest is not None
        else b64url(hashlib.sha256(digest_source).digest()),
    }
    if omit:
        for key in omit:
            claims.pop(key, None)
    if extra:
        claims.update(extra)
    return jwt.encode(claims, secret, algorithm=algorithm)


def make_none_assertion(body: bytes, **claim_overrides) -> str:
    now = int(time.time())
    claims = {
        "iss": "rafiq-java",
        "aud": "rafiq-ai-service",
        "sub": "1",
        "role": "PERSONNEL",
        "iat": now,
        "exp": now + 60,
        "jti": b64url(os.urandom(16)),
        "req": b64url(hashlib.sha256(body).digest()),
    }
    claims.update(claim_overrides)
    header = b64url(
        json.dumps(
            {"alg": "none", "typ": "JWT"}, separators=(",", ":")
        ).encode("utf-8")
    )
    payload = b64url(
        json.dumps(claims, separators=(",", ":"), ensure_ascii=False).encode(
            "utf-8"
        )
    )
    return f"{header}.{payload}."
