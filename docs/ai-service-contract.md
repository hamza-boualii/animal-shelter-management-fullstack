# Rafiq AI Service Contract — Phase 2

- **Status:** Proposed for review (Checkpoint 2)
- **Date:** 2026-12-14
- **Scope:** Java-mediated assistant chat through the Python AI service and Ollama
- **Owner:** Rafiq application

This document is the agreed contract between the React frontend, the Java backend, and
the Python AI service for Phase 2. It must be reviewed and accepted before Checkpoint 3
implementation begins.

---

## 1. Goal and non-goals

### Goal

Move AI orchestration out of React and into Python while Java remains the security and
business-data authority.

The Phase 2 vertical slice is:

```
React -> Java -> Python -> Ollama -> Python -> Java -> React
```

The slice covers ordinary assistant chat only.

### Non-goals for Phase 2

- No application-data retrieval or tool calling.
- No RAG and no LangChain.
- No direct Python connection to MySQL.
- No streaming responses.
- No database schema changes.
- No redesign of the assistant UI.
- No migration of the real `shelter` database.

Live shelter data will temporarily be absent from assistant answers because the
browser-built `contexte` blob is removed. This was explicitly approved and will be
restored later through authorised Java-backed retrieval tools.

---

## 2. Current flow versus Phase 2 flow

| Concern | Current | Phase 2 |
|---|---|---|
| Assistant entry point | React `POST /assistant/chat` | Unchanged |
| Session validation | Java `verifierPersonnel` | Unchanged |
| Conversation history | React sends `messages` | Unchanged |
| Shelter-data context | React builds `contexte` from four hooks | Removed |
| System prompt | Built in Java | Built in Python |
| Language detection | Java | Python |
| Model selection | Browser may pass `model` | Server configuration only |
| Java → Python authentication | None | HS256 delegated assertion |
| Python identity | None | `sub` + `role` from assertion |
| Python exposure | Loopback | Loopback, no CORS |
| Streaming | None | None (deferred) |

Relevant existing code:

- `frontend/src/pages/personnel/AssistantRafiqPage.jsx`
- `frontend/src/api/assistantApi.js`
- `backend/src/main/java/tn/enicarthage/shelter/router/Router.java`
- `backend/src/main/java/tn/enicarthage/shelter/service/AssistantService.java`
- `backend/src/main/java/tn/enicarthage/shelter/config/AssistantConfig.java`
- `ai-service/app/routes/chat.py`
- `ai-service/app/ollama_client.py`
- `ai-service/app/config.py`

---

## 3. Component responsibilities

| Component | Owns | Must never do |
|---|---|---|
| React | Chat UI, local message list, display/loading/error states | Send identity, role, or personnel IDs; call Python; build shelter-data context |
| Java | Session validation, identity derivation, authorization, input limits, service assertion, error mapping, database access | Build the Rafiq system prompt; forward the personnel session token to Python; trust browser-supplied identity |
| Python | Assertion verification, conversation orchestration, system prompt, language detection, Ollama calls | Connect to MySQL; treat the assertion as permission to call Java; expose internal details |
| Ollama | Generate the assistant reply with `rafiq:latest` | — |

---

## 4. End-to-end flow

```
React
  |  Authorization: Bearer <personnel-session-token>
  |  POST /assistant/chat  { messages: [...] }
  v
Java  (bind 127.0.0.1:8081 by default)
  |  1. Validate Bearer session against personnel_session
  |  2. Derive Personnel from the session
  |  3. Sanitise and bound messages
  |  4. Mint short-lived HS256 assertion
  |     sub = personnel id, role = PERSONNEL,
  |     aud = rafiq-ai-service, req = SHA-256(body)
  |  POST /chat  { messages: [...] }
  |  X-Rafiq-Assertion: <jwt>
  |  X-Rafiq-Request-Id: <uuid>
  v
Python  (bind 127.0.0.1:8000, no CORS)
  |  1. Verify assertion signature, alg, iss, aud, exp, jti, req
  |  2. Validate messages
  |  3. Insert the Rafiq system prompt
  |  4. Call Ollama with rafiq:latest
  v
Ollama (127.0.0.1:11434)
  |
  v
Python  ->  { response, model }
  |
  v
Java  ->  { contenu, modele }
  |
  v
React displays the reply
```

The browser never receives the assertion and never talks to Python.

---

## 5. Public contract: React ↔ Java

### 5.1 `POST /assistant/chat`

Requires a valid personnel Bearer session. This is already enforced by
`Router.routesAssistant`, which will capture the returned `Personnel`.

Request:

```json
{
  "messages": [
    { "role": "user", "content": "Bonjour Rafiq" }
  ]
}
```

Rules:

- `messages` is required and non-empty.
- `role` must be `user` or `assistant`.
- `content` must be a non-empty string.
- The final message must be from `user`.
- The browser must not send `personnelId`, `role`-as-identity, `contexte`, or `model`.
- Unknown fields are ignored for rollout compatibility, but are never trusted or forwarded.

Response `200`:

```json
{
  "contenu": "...",
  "modele": "rafiq:latest"
}
```

The shape is unchanged so the existing UI keeps working.

Error responses use the existing `{ "erreur": "..." }` envelope:

| Status | Meaning | Browser-visible message |
|---|---|---|
| `400` | Empty/invalid messages, bad role, limits exceeded, last message not `user` | A fixed validation message |
| `401` | Missing, invalid, expired, or revoked session | Existing generic authentication message |
| `503` | Python unreachable, timed out, rejected the assertion, or returned an error | `Le service IA est temporairement indisponible.` |
| `500` | Unexpected Java error | `Erreur interne du serveur.` |

Raw Python error details, assertion failures, URLs, and stack traces must never reach the
browser. They are logged server-side without secrets.

### 5.2 `GET /assistant/status`

Requires a valid personnel Bearer session. Java calls Python `GET /health` and maps the
result to the existing shape:

```json
{
  "disponible": true,
  "modele": "rafiq:latest",
  "message": "Prêt • Modèle local connecté (rafiq:latest)"
}
```

The browser never calls Python directly.

---

## 6. Internal contract: Java ↔ Python

### 6.1 `POST /chat`

Authentication: `X-Rafiq-Assertion` (see section 7).

Request:

```json
{
  "messages": [
    { "role": "user", "content": "Bonjour Rafiq" },
    { "role": "assistant", "content": "Bonjour ! Comment puis-je aider ?" },
    { "role": "user", "content": "Résume la situation du refuge." }
  ]
}
```

Rules:

- Only `user` and `assistant` roles are accepted.
- A `system` message from Java is rejected with `422`.
- `messages` must be non-empty and the final message must be `user`.
- The body must not contain identity, role, personnel IDs, session tokens, or model names.
- Identity comes only from the verified assertion.
- Model selection is not part of the body. Python uses its configured `OLLAMA_MODEL`.

Response `200`:

```json
{
  "response": "...",
  "model": "rafiq:latest"
}
```

### 6.2 `GET /health`

- Unauthenticated.
- Loopback-only.
- Returns the existing shape: `status`, `service`, `ollama`, `model`, `detail`.
- Contains no secrets, tokens, user data, or internal paths.

### 6.3 Internal error envelope

All non-2xx responses return:

```json
{
  "detail": "Short, non-sensitive description.",
  "code": "stable_machine_code"
}
```

Stable codes:

| Status | `code` | Condition |
|---|---|---|
| `401` | `invalid_assertion` | Missing, malformed, expired, replayed, or unverifiable assertion |
| `422` | `invalid_request` | Message shape or limits invalid |
| `404` | `model_not_found` | Configured Ollama model is unavailable |
| `502` | `ollama_invalid_response` | Ollama returned empty or malformed content |
| `503` | `ollama_unavailable` | Ollama is unreachable |
| `503` | `replay_cache_full` | Replay cache capacity exhausted (fail closed) |
| `503` | `service_misconfigured` | Missing or invalid internal secret/configuration |
| `504` | `ollama_timeout` | Ollama exceeded the request timeout |
| `500` | `internal_error` | Unexpected Python failure |

`detail` must never contain the assertion, the secret, a stack trace, SQL, file paths, or
personnel data.

---

## 7. Service-to-service authentication

Java authenticates to Python with a **delegated identity assertion** in compact JWS
format, signed with **HS256**.

### 7.1 Format

- Standard JWS compact serialization: `header.payload.signature`.
- Header: `{"alg":"HS256","typ":"JWT"}`.
- Transport header: `X-Rafiq-Assertion: <jwt>`.
- The assertion is **not** the personnel session token and is never sent to the browser.
- Java mints a fresh assertion per request. It is not cached or reused.

### 7.2 Claims

| Claim | Required | Value |
|---|---|---|
| `iss` | Yes | `rafiq-java` |
| `aud` | Yes | `rafiq-ai-service` |
| `sub` | Yes | Personnel id as a positive decimal string |
| `role` | Yes | `PERSONNEL` |
| `iat` | Yes | Issued-at, epoch seconds |
| `exp` | Yes | Expiry, epoch seconds; `iat + 60` by default |
| `jti` | Yes | 128-bit random value, Base64 URL-safe, no padding |
| `req` | Yes | Base64 URL-safe SHA-256 of the exact request body bytes, no padding |

No email, username, password hash, session token, database id beyond `sub`, or
authorization scope is included. Phase 2 needs identity only for the future retrieval
contract; chat itself does not use it.

### 7.3 Signing and verification rules

Java:

- Sign with HS256 using the shared secret.
- Reject configuration if the decoded secret is missing or shorter than 32 bytes.
- Set `iss`, `aud`, `sub`, `role`, `iat`, `exp`, `jti`, and `req`.
- Never log the assertion or the secret.

Python:

- Verify the signature before reading any claim.
- Pin the algorithm to **exactly `HS256`**. Reject `none`, `HS384`, `HS512`, and any
  algorithm substitution.
- Validate `iss == "rafiq-java"` and `aud == "rafiq-ai-service"`.
- Require `sub`, `role`, `iat`, `exp`, `jti`, and `req`.
- Require `role == "PERSONNEL"` and `sub` to be a positive integer string.
- Allow at most 5 seconds of clock skew.
- Require `exp > now`, `iat <= now + skew`, and `0 < exp - iat <= 120`.
- Compare the computed body hash with `req` in constant time.
- Return `401 invalid_assertion` for every verification failure, without revealing which
  check failed.

### 7.4 Libraries and versions

Use established, maintained JWT/JWS libraries. Do not hand-write token parsing or
signature verification.

| Side | Library | Version | Notes |
|---|---|---|---|
| Java | `io.jsonwebtoken:jjwt-api` | `0.12.6` | Compile-time API |
| Java | `io.jsonwebtoken:jjwt-impl` | `0.12.6` | Runtime |
| Java | `io.jsonwebtoken:jjwt-gson` | `0.12.6` | Runtime; reuses the project's Gson |
| Python | `PyJWT` | `>=2.10,<3.0` | Added to `ai-service/requirements.txt` |

JJWT's Gson serializer avoids adding Jackson. The Java implementation must still assert
that the parsed header algorithm is exactly `HS256`; PyJWT is called with
`algorithms=["HS256"]`.

### 7.5 Secret management

- Variable: `RAFIQ_INTERNAL_JWT_SECRET`.
- Encoding: Base64 URL-safe without padding.
- Minimum: 32 random bytes after decoding.
- Generated with a cryptographically secure source, for example:

```bash
python -c "import base64,secrets; print(base64.urlsafe_b64encode(secrets.token_bytes(32)).decode().rstrip('='))"
```

- The same value is configured in Java and Python.
- The value lives only in the environment or a local, git-ignored `.env` file.
- `ai-service/.env.example` may contain an empty placeholder and the generation command,
  never a real secret.
- The secret is never committed, logged, returned in an error, or included in test output.
- Phase 2 uses one active secret. Rotation is a coordinated restart of both services.
  Key ids (`kid`) and overlapping keys are deferred.

### 7.6 Replay protection

Python keeps an in-memory `jti` cache:

- **The check-and-insert operation must be atomic.** A single lock must cover both
  "has this `jti` been seen?" and "record this `jti`", so two concurrent requests carrying
  the same assertion cannot both be accepted.
- Entry TTL equals the assertion expiry plus clock skew.
- Purge expired entries on every request.
- Bounded capacity: `RAFIQ_REPLAY_CACHE_MAX_ENTRIES`, default `4096`.
- If the cache is full after purging unexpired entries, reject with
  `503 replay_cache_full` instead of evicting a live entry.
- Protect the cache with a lock.

Documented limitations:

- The cache is **in memory and resets on Python process restart.** An assertion that was
  already used before a restart could theoretically be replayed during its remaining
  validity window after the restart. The 60-second lifetime plus clock skew bounds that
  window; no assertion survives longer than roughly 65 seconds.
- The cache is **per process**. It only protects a single uvicorn worker. Multiple workers
  or multiple service instances each keep their own cache, so a replayed assertion could
  succeed against another process.
- Phase 2 therefore runs exactly one uvicorn worker. Any multi-worker, multi-instance, or
  production deployment must first add a shared replay store (for example Redis) or an
  equivalent atomic shared mechanism. The in-memory cache is a development and
  single-process safeguard, not a production replay store.

The 60-second lifetime, loopback binding, and body hash also limit the impact of a missed
replay.

### 7.7 Body binding

`req` binds the assertion to the exact JSON bytes Java sends:

1. Java serialises the request body once.
2. Java hashes those UTF-8 bytes with SHA-256 and signs the Base64 URL-safe digest.
3. Java sends those exact bytes.
4. Python reads the raw body, hashes it, and compares in constant time.

A captured assertion cannot be reused with a modified body. A captured assertion cannot
be reused at all once its `jti` is seen, and expires after 60 seconds regardless.

### 7.8 Failure behaviour

- Python refuses to start if the secret is missing, not decodable, or shorter than
  32 bytes.
- Java fails closed per assistant request if its secret is missing or invalid: the browser
  receives the generic `503`, and Java logs a configuration error without the value.
- The rest of the Java application remains available if only the assistant secret is
  misconfigured.

---

## 8. Identity and authorization

### 8.1 Java → Python

- Java derives identity exclusively from `PersonnelService.validateSession(...)` using
  the Bearer token.
- The returned `Personnel` supplies `sub` and the fixed role `PERSONNEL`.
- Browser-supplied IDs, roles, and headers are ignored.
- The personnel session token is never forwarded to Python.
- The assertion proves only "this request came from Java on behalf of this personnel".
  It grants no application-data access by itself.

### 8.2 Future Python → Java retrieval calls

The delegated assertion is **Java → Python only**.

- Java must never accept an assertion with `aud = rafiq-ai-service` as a caller credential.
- The assertion is not an API key, an authorization grant, or a database credential.
- When retrieval tools are added, Python → Java calls must use a separate, independently
  authenticated service mechanism.
- Every retrieval call must be authorised by Java against the current personnel identity
  and the requested resource, per call.
- Python must not be able to enumerate or mutate data beyond what Java authorises for
  that request.

This separation is structural: the assertion audience names Python, so Java rejects it by
construction.

---

## 9. Prompt and conversation ownership

### Python owns

- The Rafiq system prompt.
- Language detection for French, English, and Arabic.
- Assembling `[system] + conversation` for Ollama.
- Ollama invocation and response validation.

### Java owns

- Session validation and identity derivation.
- Conversation sanitisation and limits.
- Assertion minting.
- Public error mapping and logging.

### Conversation behaviour

- Java forwards only `user` and `assistant` messages.
- Python inserts exactly one `system` message at the start.
- The existing French, English, and Arabic prompt text is moved verbatim from
  `AssistantService` to Python. Wording, tone, Markdown rules, and language constraints do
  not change.
- Phase 2 is stateless on the server. The browser supplies the conversation history; the
  server stores nothing.
- History is untrusted input. Prompt injection through history remains possible, but has
  no tool or data access to exploit in this phase.

---

## 10. Validation limits

Enforced by Java and repeated by Python as defence in depth:

| Limit | Value |
|---|---|
| Maximum messages | 50 |
| Maximum characters per message | 8,000 |
| Maximum total characters | 32,000 |
| Maximum request body | 64 KB |
| Allowed roles | `user`, `assistant` |
| Final message role | `user` |
| Empty content | Rejected |

Java trims the oldest messages to fit the limits while preserving the final user message.
Python rejects anything still outside the limits with `422 invalid_request`.

---

## 11. Timeouts and error handling

| Hop | Timeout | Behaviour |
|---|---|---|
| React → Java | Browser default | Java returns a stable error envelope |
| Java connect → Python | 3 s | `503` generic |
| Java read → Python | 180 s | `503` generic |
| Java → Python status | 10 s | Status badge shows unavailable |
| Python → Ollama | 120 s | `504 ollama_timeout` |
| Assertion lifetime | 60 s | `401` after expiry |
| Clock skew | 5 s | Applied consistently |

Java's read timeout is intentionally longer than Python's Ollama timeout so Python can
return a structured error first. Phase 2 performs no automatic retries.

Java maps every Python non-2xx, timeout, and connection failure to the same fixed
user-facing message. Logging includes the request id, status code, latency, and stable
error code, but not message content, assertions, tokens, or secrets.

---

## 12. Configuration

### Java

| Variable | Default | Purpose |
|---|---|---|
| `PYTHON_AI_URL` | `http://localhost:8000` | Python base URL (existing) |
| `PYTHON_AI_TIMEOUT_SECONDS` | `180` | Chat read timeout (existing) |
| `PYTHON_AI_CONNECT_TIMEOUT_SECONDS` | `3` | Connect timeout (existing) |
| `PYTHON_AI_STATUS_TIMEOUT_SECONDS` | `10` | Status timeout (existing) |
| `RAFIQ_INTERNAL_JWT_SECRET` | none | Shared HS256 secret; required |
| `RAFIQ_ASSERTION_TTL_SECONDS` | `60` | Assertion lifetime; capped at 120 |

### Python

| Variable | Default | Purpose |
|---|---|---|
| `OLLAMA_URL` | `http://localhost:11434` | Ollama base URL (existing) |
| `OLLAMA_MODEL` | `rafiq` | Model name (existing) |
| `REQUEST_TIMEOUT_SECONDS` | `120` | Ollama timeout (existing) |
| `RAFIQ_INTERNAL_JWT_SECRET` | none | Shared HS256 secret; required |
| `RAFIQ_ASSERTION_ISSUER` | `rafiq-java` | Expected `iss` |
| `RAFIQ_ASSERTION_AUDIENCE` | `rafiq-ai-service` | Expected `aud` |
| `RAFIQ_ASSERTION_LEEWAY_SECONDS` | `5` | Clock skew |
| `RAFIQ_REPLAY_CACHE_MAX_ENTRIES` | `4096` | Replay cache bound |

The Python service binds `127.0.0.1:8000` and runs one uvicorn worker.

---

## 13. Logging and privacy

- Never log personnel passwords, password hashes, salts, session tokens, the shared
  secret, the full assertion, or request bodies.
- Logging may include request id, HTTP status, stable error code, latency, assertion
  `jti`, and personnel `sub`.
- Do not log assistant message content by default; it may contain personal data.
- Python logs assertion failures as a category, not the token.
- Java logs Python failure categories and status codes, not Python's raw detail.

---

## 14. Database and environment safeguards

- No schema changes in Phase 2.
- Python has no JDBC/MySQL driver, no database URL, and no database credentials.
- Java remains the only component that accesses MySQL.
- The real `shelter` database must not be modified, migrated, recreated, seeded, or
  reset.
- `database/database.sql` must not be executed.
- Tests that need a database use only `shelter_auth_test`.
- A test personnel account may be provisioned only in `shelter_auth_test` through the
  guarded `CreatePersonnel` tool.
- No table or row in `shelter` is read or written during Phase 2 verification.

---

## 15. Deployment and network exposure

- Python binds `127.0.0.1:8000`.
- Python has no CORS middleware; browser cross-origin requests are not allowed.
- Java binds `127.0.0.1:8081` by default.
- The React app talks only to Java.
- If the services are later containerised, the loopback assumption is replaced by a
  private network policy. The assertion requirement remains mandatory.
- `/health` is the only unauthenticated Python endpoint and exposes only status and model
  information.

---

## 16. Test requirements

### Python

- Valid assertion and body → `200`.
- Missing header → `401`.
- Malformed token → `401`.
- Wrong signature → `401`.
- Wrong issuer or audience → `401`.
- Expired assertion → `401`.
- `alg: none` and `HS512` → `401`.
- Body hash mismatch → `401`.
- Replayed `jti` → `401`.
- `system` role in messages → `422`.
- Message and size limits → `422`.
- Ollama unavailable → `503`.
- Ollama timeout → `504`.
- Missing model → `404`.
- Empty/malformed Ollama response → `502`.
- Replay cache purges expired entries and refuses when full.
- `/health` still reports degraded state correctly.

### Java

- Assertion has the required claims, HS256 header, 60-second lifetime, unique `jti`, and
  correct `req`.
- Sanitiser strips `system`, rejects bad roles, enforces limits, and preserves the final
  user message.
- The personnel Bearer token is not present in the Python request.
- Missing/short secret fails closed with the generic `503`.
- Python errors and timeouts never leak internal detail to the browser.

### Integration

- Authenticated personnel can chat end to end through Python and Ollama.
- Unauthenticated request → `401`.
- Expired or revoked session → `401`.
- Direct Python `POST /chat` without an assertion → `401`.
- Direct Python `POST /chat` with a bad assertion → `401`.
- Browser-origin preflight to Python is not allowed.
- Python down or timing out → generic Java `503`.
- Existing personnel authentication, animal/dossier/donation/demand flows, and the public
  site continue to work.

---

## 17. Deferred work

- Streaming responses (SSE or chunked JSON) from Python through Java to React.
- Java-backed retrieval tools and per-call Java authorization.
- Independent Python → Java service authentication.
- Shared replay protection for multi-worker, multi-instance, and production deployment.
- JWT key rotation with `kid`.
- Assistant request rate limiting and per-user quotas.
- Server-side conversation persistence or summarisation.

---

## 18. Change control

- This contract changes only by explicit review and approval.
- Any weakening of authentication, authorization, limits, logging privacy, or database
  safeguards requires a written update to this document first.
- Implementation must not silently change claim names, algorithms, audiences, timeouts,
  or error codes.
