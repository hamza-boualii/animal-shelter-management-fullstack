import threading
import time

import pytest

from app.security.assertion import (
    AssertionVerifier,
    InvalidAssertionError,
    ReplayCache,
    ReplayCacheFullError,
)
from tests.helpers import (
    json_bytes,
    make_assertion,
    make_none_assertion,
)

SECRET = b"z" * 32
BODY = json_bytes({"messages": [{"role": "user", "content": "Bonjour"}]})


def make_verifier(**kwargs) -> AssertionVerifier:
    return AssertionVerifier(
        SECRET,
        "rafiq-java",
        "rafiq-ai-service",
        leeway_seconds=5,
        **kwargs,
    )


def test_replay_cache_check_and_insert_is_atomic():
    cache = ReplayCache(64, clock=lambda: 1000.0)
    barrier = threading.Barrier(16)
    results = []
    results_lock = threading.Lock()

    def worker():
        barrier.wait()
        result = cache.check_and_insert("same-jti", 2000.0)
        with results_lock:
            results.append(result)

    threads = [threading.Thread(target=worker) for _ in range(16)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()

    assert results.count(True) == 1
    assert results.count(False) == 15


def test_replay_cache_purges_expired_entries():
    now = [1000.0]
    cache = ReplayCache(10, clock=lambda: now[0])

    assert cache.check_and_insert("jti", 1010.0) is True
    now[0] = 1010.0

    assert cache.check_and_insert("jti", 1020.0) is True


def test_replay_cache_is_bounded_and_fails_closed():
    cache = ReplayCache(1, clock=lambda: 1000.0)

    assert cache.check_and_insert("first", 2000.0) is True
    with pytest.raises(ReplayCacheFullError):
        cache.check_and_insert("second", 2000.0)


def test_verifier_accepts_valid_assertion():
    verifier = make_verifier()
    token = make_assertion(SECRET, BODY)

    claims = verifier.verify(token, BODY)

    assert claims.personnel_id == 1
    assert claims.role == "PERSONNEL"
    assert claims.jti
    assert claims.expires_at > claims.issued_at


def test_verifier_rejects_missing_assertion():
    verifier = make_verifier()

    with pytest.raises(InvalidAssertionError):
        verifier.verify(None, BODY)
    with pytest.raises(InvalidAssertionError):
        verifier.verify("   ", BODY)


def test_verifier_rejects_wrong_signature():
    verifier = make_verifier()
    token = make_assertion(b"y" * 32, BODY)

    with pytest.raises(InvalidAssertionError):
        verifier.verify(token, BODY)


def test_verifier_rejects_wrong_issuer_and_audience():
    verifier = make_verifier()

    wrong_issuer = make_assertion(SECRET, BODY, issuer="someone-else")
    wrong_audience = make_assertion(SECRET, BODY, audience="someone-else")

    with pytest.raises(InvalidAssertionError):
        verifier.verify(wrong_issuer, BODY)
    with pytest.raises(InvalidAssertionError):
        verifier.verify(wrong_audience, BODY)


def test_verifier_rejects_expired_assertion():
    verifier = make_verifier()
    token = make_assertion(
        SECRET,
        BODY,
        issued_at=int(time.time()) - 120,
        ttl=60,
    )

    with pytest.raises(InvalidAssertionError):
        verifier.verify(token, BODY)


def test_verifier_rejects_future_issued_at():
    verifier = make_verifier()
    token = make_assertion(
        SECRET,
        BODY,
        issued_at=int(time.time()) + 60,
        ttl=60,
    )

    with pytest.raises(InvalidAssertionError):
        verifier.verify(token, BODY)


def test_verifier_rejects_excessive_or_non_positive_ttl():
    verifier = make_verifier()

    with pytest.raises(InvalidAssertionError):
        verifier.verify(make_assertion(SECRET, BODY, ttl=121), BODY)
    with pytest.raises(InvalidAssertionError):
        verifier.verify(make_assertion(SECRET, BODY, ttl=0), BODY)


def test_verifier_rejects_wrong_role_and_subject():
    verifier = make_verifier()

    with pytest.raises(InvalidAssertionError):
        verifier.verify(make_assertion(SECRET, BODY, role="ADOPTANT"), BODY)
    with pytest.raises(InvalidAssertionError):
        verifier.verify(make_assertion(SECRET, BODY, subject="abc"), BODY)
    with pytest.raises(InvalidAssertionError):
        verifier.verify(make_assertion(SECRET, BODY, subject="0"), BODY)


def test_verifier_rejects_missing_required_claims():
    verifier = make_verifier()

    for claim in ("iss", "aud", "sub", "role", "iat", "exp", "jti", "req"):
        token = make_assertion(SECRET, BODY, omit={claim})
        with pytest.raises(InvalidAssertionError):
            verifier.verify(token, BODY)


def test_verifier_rejects_body_hash_mismatch():
    verifier = make_verifier()
    token = make_assertion(SECRET, BODY, body_for_hash=b"different")

    with pytest.raises(InvalidAssertionError):
        verifier.verify(token, BODY)


def test_verifier_rejects_replayed_assertion():
    verifier = make_verifier()
    token = make_assertion(SECRET, BODY)

    verifier.verify(token, BODY)

    with pytest.raises(InvalidAssertionError):
        verifier.verify(token, BODY)


def test_verifier_rejects_other_algorithms():
    verifier = make_verifier()

    with pytest.raises(InvalidAssertionError):
        verifier.verify(make_none_assertion(BODY), BODY)
    with pytest.raises(InvalidAssertionError):
        verifier.verify(
            make_assertion(b"z" * 64, BODY, algorithm="HS512"), BODY
        )


def test_verifier_rejects_overlong_jti():
    verifier = make_verifier()
    token = make_assertion(SECRET, BODY, jti="x" * 129)

    with pytest.raises(InvalidAssertionError):
        verifier.verify(token, BODY)


def test_verifier_raises_when_replay_cache_is_full():
    verifier = make_verifier(replay_cache=ReplayCache(1))

    verifier.verify(make_assertion(SECRET, BODY), BODY)

    with pytest.raises(ReplayCacheFullError):
        verifier.verify(make_assertion(SECRET, BODY), BODY)
