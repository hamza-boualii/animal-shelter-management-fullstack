# Rafiq AI Service Contract — Phase 2

- **Status:** Approved — Checkpoint 2 contract; extended by Checkpoint 6 (retrieval
  foundation)
- **Date:** 2026-12-14
- **Scope:** Java-mediated assistant chat through the Python AI service, plus the
  authenticated read-only retrieval foundation Python will use in Checkpoint 7
- **Owner:** Rafiq application

This document is the agreed contract between the React frontend, the Java backend, and
the Python AI service. Checkpoints 2–5 implemented the chat slice. Checkpoint 6 adds a
separate Python → Java retrieval credential and internal read-only endpoints, without
adding model tool calling.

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

### Non-goals for this phase

- No model tool calling, tool schemas, `tool_calls` parsing, or execution loops.
- No RAG and no LangChain.
- No direct Python connection to MySQL.
- No streaming responses.
- No database schema changes.
- No redesign of the assistant UI.
- No migration of the real `shelter` database.

Checkpoint 6 adds only the retrieval *foundation*: a short-lived Java-issued credential
that Python carries, and internal read-only Java endpoints. Python does not yet call them
during chat, and the model never sees them. Tool calling is Checkpoint 7.

Live shelter data is temporarily absent from assistant answers because the browser-built
`contexte` blob was removed in Checkpoint 5. It will be restored through the authorised
retrieval endpoints described here.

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
| Python → Java retrieval | None | Short-lived HS256 retrieval token; internal read-only endpoints |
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
| Java | Session validation, identity derivation, authorization, input limits, service assertion, retrieval credential minting, internal retrieval authorization, error mapping, database access | Build the Rafiq system prompt; forward the personnel session token to Python; trust browser-supplied identity; expose retrieval tokens to the browser or model |
| Python | Assertion verification, conversation orchestration, system prompt, language detection, Ollama calls, holding the per-request retrieval credential server-side | Connect to MySQL; treat the assertion as permission to call Java; expose the retrieval credential to the model or logs; choose arbitrary Java URLs |
| Ollama | Generate the assistant reply with `rafiq` | — |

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
  |  5. Mint short-lived retrieval token
  |     sub = personnel id, role = PERSONNEL,
  |     aud = rafiq-java-retrieval, scope = read categories
  |     signed with a separate retrieval secret
  |  POST /chat  { messages: [...] }
  |  X-Rafiq-Assertion: <jwt>
  |  X-Rafiq-Retrieval-Token: <jwt>
  |  X-Rafiq-Request-Id: <uuid>
  v
Python  (bind 127.0.0.1:8000, no CORS)
  |  1. Verify assertion signature, alg, iss, aud, exp, jti, req
  |  2. Validate messages
  |  3. Keep verified identity and retrieval token in request state
  |  4. Insert the Rafiq system prompt
  |  5. Call Ollama with rafiq
  |
  |  (Checkpoint 7 only) If/ when retrieval is required:
  |     GET http://127.0.0.1:8081/internal/assistant/...
  |     X-Rafiq-Retrieval-Token: <same token>
  |     -> Java re-verifies token, personnel, and scope per call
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

The browser never receives the assertion or the retrieval token, and never talks to
Python. The model never receives either credential.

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
  "modele": "rafiq"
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
  "modele": "rafiq",
  "message": "Prêt • Modèle local connecté (rafiq)"
}
```

The browser never calls Python directly.

---

## 6. Internal contract: Java ↔ Python

### 6.1 `POST /chat`

Authentication: `X-Rafiq-Assertion` (see section 7) **and**
`X-Rafiq-Retrieval-Token` (see section 8.2). The retrieval token is an opaque delegated
credential to Python: it is retained only in server-side request state for later calls to
Java and is never inserted into prompt or conversation content.

Python rejects a missing or malformed retrieval token with `401 invalid_retrieval_context`
before calling Ollama.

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
  "model": "rafiq"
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
| `401` | `invalid_retrieval_context` | Missing, duplicated, or malformed retrieval token |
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

### 8.2 Python → Java retrieval authentication

The delegated assertion is **Java → Python only**. The retrieval credential is a
separate token, **Python → Java only**.

- Java must never accept an assertion with `aud = rafiq-ai-service` as a caller credential.
- Java must never accept a retrieval token with `aud = rafiq-java-retrieval` on a public
  or personnel-session route.
- The assertion is not an API key, an authorization grant, or a database credential.
- Every retrieval call is independently authenticated and authorised by Java against the
  current personnel identity and the requested resource.
- Python cannot enumerate or mutate data beyond the scopes Java issued for that request.

This separation is structural: audience values differ, signing secrets differ, and the
public router dispatch is separate from `/internal/...`.

#### Token format

- Compact JWS, header `{"alg":"HS256","typ":"JWT"}`.
- Transport header: `X-Rafiq-Retrieval-Token: <jwt>`.
- Minted by Java when a chat request starts; it is not the personnel session token and is
  never sent to the browser.
- Java sends it to Python alongside the assertion. Python stores it in request state and
  presents it unchanged on retrieval calls.

#### Claims

| Claim | Required | Value |
|---|---|---|
| `iss` | Yes | `rafiq-java` |
| `aud` | Yes | `rafiq-java-retrieval` |
| `sub` | Yes | Personnel id as a positive decimal string |
| `role` | Yes | `PERSONNEL` |
| `iat` | Yes | Issued-at, epoch seconds |
| `exp` | Yes | Expiry, epoch seconds; default `iat + 60`, hard maximum `iat + 120` |
| `jti` | Yes | Random, unique token id |
| `scope` | Yes | Space-separated read scopes (see below) |

No email, username, password hash, session token, database credential, or arbitrary SQL
is included. The identity is always derived from the authenticated personnel session;
Python cannot supply or override a personnel id.

#### Scopes

| Scope | Grants |
|---|---|
| `shelter.animals.read` | Animal aggregate summary |
| `shelter.adoptions.read` | Pending-adoption count and a limited list |
| `shelter.medical.read` | Medical aggregates and limited case summaries |
| `shelter.donations.read` | Donation aggregates |

The existing application model has one authenticated role, `PERSONNEL`, which may read
all four categories. Scopes are an explicit, narrow capability list so future role
changes or read restrictions are visible and enforceable per endpoint. Python requests
no scopes: Java chooses the fixed assistant read set.

#### Signing and verification rules

Java mints and Java verifies:

- Use a **dedicated retrieval secret**, separate from `RAFIQ_INTERNAL_JWT_SECRET`
  (see section 8.3).
- Reject configuration if the decoded secret is missing or shorter than 32 random bytes.
- Pin verification to **exactly `HS256`**; reject `none`, `HS384`, `HS512`, and algorithm
  substitution.
- Require `iss == "rafiq-java"`, `aud == "rafiq-java-retrieval"`,
  `role == "PERSONNEL"`, a positive integer `sub`, `iat`, `exp`, `jti`, and `scope`.
- Allow at most 5 seconds of clock skew.
- Require `exp > now` and `0 < exp - iat <= 120`.
- Reject unknown, malformed, oversized, or empty scopes.
- Check that the personnel identified by `sub` still exists before serving data.
- Return `401` for every authentication failure and `403` for an authenticated caller
  whose scope does not cover the operation, without revealing which check failed.

### 8.3 Retrieval secret management

- Variable: `RAFIQ_RETRIEVAL_JWT_SECRET`.
- A dedicated secret, **not** shared with `RAFIQ_INTERNAL_JWT_SECRET`. A compromise of the
  chat assertion secret must not mint retrieval credentials, and vice versa.
- Encoding: Base64 URL-safe without padding.
- Minimum: 32 random bytes after decoding.
- Generated with a cryptographically secure source, for example:

```bash
python -c "import base64,secrets; print(base64.urlsafe_b64encode(secrets.token_bytes(32)).decode().rstrip('='))"
```

- Java requires it to mint and to verify. Python does **not** need it: Python only
  transports the opaque token.
- Never committed, logged, returned to the browser, or placed in model context.
- Phase 2 uses one active retrieval secret. Rotation is a coordinated restart in which
  in-flight chat requests may fail closed.
- Filter this value out of any published artifact, test output, and diagnostic log.

### 8.4 Internal retrieval API

All routes are:

- `GET` only. Any other method is rejected.
- Served only under `/internal/...` and bound to the same loopback interface as Java.
- Authenticated per request with `X-Rafiq-Retrieval-Token`.
- Authorised per request against `sub`, the personnel record, and the required scope.
- Read-only. No endpoint writes, mutates, or accepts SQL, table names, column names, or
  arbitrary query expressions.

Common failure responses use the existing Java error envelope:

| Status | Meaning |
|---|---|
| `401` | Missing, malformed, expired, or unverifiable retrieval token; unknown personnel |
| `403` | Valid token, insufficient scope |
| `400` | Invalid `limit` or unsupported method |
| `404` | Unknown internal route |
| `503` | Retrieval configuration unavailable |

#### `GET /internal/assistant/animals/summary`

Scope: `shelter.animals.read`.

```json
{
  "total": 12,
  "byStatus": {
    "DISPONIBLE": 7,
    "EN_ATTENTE_ADOPTION": 2,
    "ADOPTE": 2,
    "EN_SOIN": 1
  }
}
```

Every status known to the application is present, including zero counts. No names,
descriptions, photos, or personnel identifiers.

#### `GET /internal/assistant/adoptions/pending?limit=10`

Scope: `shelter.adoptions.read`.

```json
{
  "pendingCount": 4,
  "returnedCount": 2,
  "items": [
    {
      "id": 9,
      "animalId": 3,
      "animalName": "Milo",
      "animalSpecies": "CHAT",
      "requestDate": "2026-12-01"
    }
  ]
}
```

- `limit` defaults to `10` and is clamped to `20`; values below `1` are rejected.
- Items are ordered oldest request first.
- No adopter name, e-mail, phone, motivation, or free text.

#### `GET /internal/assistant/medical/summary?limit=10`

Scope: `shelter.medical.read`.

```json
{
  "totalCases": 8,
  "withActiveTreatment": 3,
  "withAllergies": 2,
  "sterilised": 5,
  "items": [
    {
      "animalId": 7,
      "animalName": "Nina",
      "treatments": "Antibiotiques",
      "allergies": null,
      "sterilised": true
    }
  ]
}
```

- `limit` defaults to `10` and is clamped to `20`.
- Only cases with an active treatment or allergy are listed, newest first.
- Free text is truncated to a bounded length.
- No clinical descriptions, document URLs, photo URLs, or personnel identifiers.

#### `GET /internal/assistant/donations/summary`

Scope: `shelter.donations.read`.

```json
{
  "totalDonations": 10,
  "moneyDonations": 6,
  "inKindDonations": 4,
  "totalMoneyAmount": 1250.50
}
```

Aggregates only. No donor name, phone, e-mail, date, or individual donation description.

### 8.5 Retrieval replay protection and limitations

The retrieval token is deliberately **not one-use**: a single chat request may need
several reads within its short lifetime.

- Java verifies expiry and signature on every call. Replaying a captured token within its
  validity window is accepted, so the protection is short TTL (default 60 s, maximum
  120 s), loopback transport, and per-call personnel/scope checks.
- A captured retrieval token cannot escalate scope or change `sub`; both are signed.
- In-memory `jti` replay caching is intentionally not used for retrieval; it would break
  legitimate multi-read requests. Any future shared replay store must preserve
  multiple-read semantics.
- If the token expires while Python is still working, subsequent retrieval calls fail
  closed with `401`. Checkpoint 7 must decide whether to mint a fresh token per retrieval
  burst; Checkpoint 6 does not.
- Loopback binding is a deployment assumption, not an authentication mechanism. A shared
  or containerised deployment must add a private network policy and keep both token
  verification and per-call authorization.

### 8.6 Failure behaviour

- Java fails closed per assistant request if the retrieval secret is missing or invalid:
  the browser receives the generic `503` and Java logs a configuration category without
  the value.
- Python fails the chat request with `401 invalid_retrieval_context` when the retrieval
  header is missing, duplicated, or malformed, before calling Ollama.
- Python's retrieval client maps connection, timeout, HTTP, and malformed responses to
  stable internal errors and never logs the token or retrieved data.
- The rest of the Java application remains available if only the retrieval secret is
  misconfigured.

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
| Python → Java retrieval connect | 3 s | Stable `retrieval_unavailable` |
| Python → Java retrieval read | 10 s | Stable `retrieval_timeout` |
| Assertion lifetime | 60 s | `401` after expiry |
| Retrieval token lifetime | 60 s default, 120 s max | `401` after expiry |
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
| `RAFIQ_RETRIEVAL_JWT_SECRET` | none | Dedicated retrieval HS256 secret; required |
| `RAFIQ_RETRIEVAL_TTL_SECONDS` | `60` | Retrieval token lifetime; capped at 120 |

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
| `JAVA_INTERNAL_URL` | `http://127.0.0.1:8081` | Java internal retrieval base URL |
| `JAVA_RETRIEVAL_CONNECT_TIMEOUT_SECONDS` | `3` | Retrieval connect timeout |
| `JAVA_RETRIEVAL_TIMEOUT_SECONDS` | `10` | Retrieval read timeout |

Python does not receive and does not need `RAFIQ_RETRIEVAL_JWT_SECRET`. It only carries
the token Java minted.

The Python service binds `127.0.0.1:8000` and runs one uvicorn worker.
`start-rafiq.bat` generates both secrets per launch when they are unset. Changing either
secret requires restarting **both** Java and Python together; restarting only one leaves
chat or retrieval failing closed.

---

## 13. Logging and privacy

- Never log personnel passwords, password hashes, salts, session tokens, the shared
  secrets, the full assertion, the retrieval token, or request bodies.
- Logging may include request id, HTTP status, stable error code, latency, assertion
  `jti`, and personnel `sub`.
- Do not log assistant message content by default; it may contain personal data.
- Do not log retrieval responses, aggregate values, or the retrieval token.
- Python logs assertion and retrieval-context failures as a category, not the token.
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
- Retrieval context missing, duplicated, or malformed → `401 invalid_retrieval_context`.
- Verified identity and retrieval token are retained in request state, never in prompt
  messages or responses.
- Retrieval client: success, `401`, `403`, `5xx`, connection failure, timeout, malformed
  JSON, missing fields, invalid token shape, and token-free error messages.
- Retrieval client sends only fixed paths and bounded `limit` values.

### Java

- Assertion has the required claims, HS256 header, 60-second lifetime, unique `jti`, and
  correct `req`.
- Retrieval token has the required claims, HS256 header, separate secret, 60-second
  lifetime, unique `jti`, and explicit scopes.
- Sanitiser strips `system`, rejects bad roles, enforces limits, and preserves the final
  user message.
- The personnel Bearer token is not present in the Python request.
- Missing/short assertion or retrieval secret fails closed with the generic `503`.
- Python errors and timeouts never leak internal detail to the browser.
- Internal endpoints reject missing, bad-signature, wrong-issuer, wrong-audience,
  expired, invalid-role, missing-claim, and insufficient-scope retrieval tokens.
- Internal endpoints reject a personnel-session `Authorization` header used instead of a
  retrieval token.
- Personnel identity comes only from the token; query parameters and bodies cannot spoof
  it.
- Endpoint authorization permits the matching scope, forbids a valid token with the wrong
  scope, and rejects an unknown/deleted personnel id.
- List limits are enforced and clamped; responses contain no adopter, donor, or personnel
  personal data; no write methods are accepted.

### Integration

- Authenticated personnel can chat end to end through Python and Ollama.
- Unauthenticated request → `401`.
- Expired or revoked session → `401`.
- Direct Python `POST /chat` without an assertion → `401`.
- Direct Python `POST /chat` with a bad assertion → `401`.
- Direct Python `POST /chat` without the retrieval header → `401`.
- Browser-origin preflight to Python is not allowed.
- Python down or timing out → generic Java `503`.
- Existing personnel authentication, animal/dossier/donation/demand flows, and the public
  site continue to work.
- The real `shelter` database is neither read nor written by retrieval tests.

---

## 17. Deferred work

- Streaming responses (SSE or chunked JSON) from Python through Java to React.
- Model-driven tool calling: Ollama `tools=`, tool schemas, `tool_calls` parsing,
  execution loops, and tool-result injection.
- Wiring Python's retrieval client into a chat/tool flow and deciding how to refresh an
  expired retrieval token.
- Shared replay protection for multi-worker, multi-instance, and production deployment.
- JWT and retrieval key rotation with `kid`.
- Assistant request rate limiting and per-user quotas.
- Server-side conversation persistence or summarisation.

---

## 18. Change control

- This contract changes only by explicit review and approval.
- Any weakening of authentication, authorization, limits, logging privacy, or database
  safeguards requires a written update to this document first.
- Implementation must not silently change claim names, algorithms, audiences, header
  names, scopes, timeouts, or error codes.

### Checkpoint 6 change note

Checkpoint 6 (retrieval foundation) was approved before implementation and makes these
changes:

- Status moves from proposed to approved.
- Adds a dedicated Python → Java retrieval credential with audience
  `rafiq-java-retrieval`, scopes, and its own signing secret.
- Adds four internal read-only retrieval endpoints with narrow DTOs and hard list limits.
- Python now requires and retains the retrieval token server-side for each chat request.
- Adds `JAVA_INTERNAL_URL` and retrieval timeouts to Python configuration.
- Adds `RAFIQ_RETRIEVAL_JWT_SECRET` and `RAFIQ_RETRIEVAL_TTL_SECONDS` to Java
  configuration.
- Normalises model examples to `rafiq`.
- Explicitly does **not** add model tool calling, tool schemas, execution loops, RAG,
  streaming, direct Python → MySQL access, or schema changes.
- Leaves the existing Java → Python assertion purpose, claims, audience, algorithm, and
  replay rules unchanged.
