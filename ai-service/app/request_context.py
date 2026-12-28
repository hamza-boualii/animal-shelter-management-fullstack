from dataclasses import dataclass, field

from fastapi import Request


@dataclass(frozen=True)
class RequestIdentity:
    """Verified identity and delegated retrieval credential for one request.

    ``retrieval_token`` is deliberately excluded from ``repr`` so it cannot be
    accidentally written to logs. It is never placed in Ollama messages.
    """

    personnel_id: int
    role: str
    retrieval_token: str = field(repr=False)
    assertion_jti: str = field(repr=False)


def identity_from_request(request: Request) -> RequestIdentity:
    """Return the identity established by the authenticated chat route."""
    identity = getattr(request.state, "identity", None)
    if not isinstance(identity, RequestIdentity):
        raise RuntimeError("Request identity is not available.")
    return identity
