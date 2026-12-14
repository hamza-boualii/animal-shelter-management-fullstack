import base64
import os

# The application module creates a FastAPI app at import time, so these values
# must exist before any test module imports app.main.
_TEST_SECRET = (
    base64.urlsafe_b64encode(b"rafiq-test-secret-" + b"x" * 16)
    .decode("ascii")
    .rstrip("=")
)
os.environ["RAFIQ_INTERNAL_JWT_SECRET"] = _TEST_SECRET
os.environ["RAFIQ_ASSERTION_ISSUER"] = "rafiq-java"
os.environ["RAFIQ_ASSERTION_AUDIENCE"] = "rafiq-ai-service"
os.environ["RAFIQ_ASSERTION_LEEWAY_SECONDS"] = "5"
os.environ["RAFIQ_REPLAY_CACHE_MAX_ENTRIES"] = "4096"
