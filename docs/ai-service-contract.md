# Rafiq AI Service Contract — Phase 2

- **Status:** Approved — Checkpoint 2 contract; extended by Checkpoint 6 (retrieval
  foundation) and Checkpoint 7 (Ollama tool calling)
- **Date:** 2026-12-28
- **Scope:** Java-mediated assistant chat through the Python AI service, the
  authenticated read-only retrieval foundation, and bounded read-only model tool calling
- **Owner:** Rafiq application

This document is the agreed contract between the React frontend, the Java backend, and
the Python AI service. Checkpoints 2–5 implemented the chat slice. Checkpoint 6 added a
separate Python → Java retrieval credential and internal read-only endpoints, without
model tool calling. Checkpoint 7 adds bounded, read-only Ollama tool calling for the
four approved tools.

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

- No RAG and no LangChain.
- No direct Python connection to MySQL.
- No streaming responses.
- No database schema changes.
- No redesign of the assistant UI.
- No migration of the real `shelter` database.
- No write-capable tools or model-selected URLs, endpoints, SQL, or table names.
- No new Java endpoints, authentication contracts, or model downloads/replacements.

Checkpoint 6 added the retrieval *foundation*: a short-lived Java-issued credential that
Python carries, and internal read-only Java endpoints. Checkpoint 7 connects those
endpoints to four fixed read-only tools executed by Python inside a bounded orchestration
loop. The model never sees the retrieval token or the Java endpoints.

Live shelter data is available to the assistant only through the authorised retrieval
endpoints described here and the four approved tools.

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
| Model tools | None | Four fixed read-only tools in a bounded loop (Checkpoint 7) |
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
| Python | Assertion verification, conversation orchestration, system prompt, language detection, Ollama calls and tool-call loop, fixed read-only tool validation/dispatch, holding the per-request retrieval credential server-side | Connect to MySQL; treat the assertion as permission to call Java; expose the retrieval credential to the model or logs; choose arbitrary Java URLs or endpoints; execute model-selected SQL or writes |
| Ollama | Generate the assistant reply and tool-call requests with `rafiq` | — |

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
  |  5. Call Ollama with rafiq and the four fixed read-only tools
  |  6. If Ollama returns valid tool calls (bounded to 2 rounds x 2 calls):
  |     - append the assistant tool-call message
  |     - validate tool names/arguments against the fixed allowlist
  |     - GET fixed internal read-only path
  |       X-Rafiq-Retrieval-Token: <same token>
  |       -> Java re-verifies token, personnel, and scope per call
  |     - append one role=tool message per call in original order
  |     - call Ollama again, within the 170 s orchestration deadline
  |  7. After the final tool round, call Ollama without tools for the final answer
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
| `502` | `ollama_invalid_response` | Ollama returned empty, malformed, or invalid tool-call output |
| `503` | `ollama_unavailable` | Ollama is unreachable |
| `503` | `replay_cache_full` | Replay cache capacity exhausted (fail closed) |
| `503` | `service_misconfigured` | Missing or invalid internal secret/configuration |
| `503` | `assistant_tool_limit_exceeded` | Model exceeded per-round or total tool-call limits |
| `504` | `ollama_timeout` | Ollama exceeded the request timeout |
| `504` | `assistant_timeout` | The overall 170-second orchestration deadline expired |
| `502` | `retrieval_auth_failed` | Java rejected the retrieval credential |
| `502` | `retrieval_forbidden` | Java denied the retrieval scope |
| `502` | `retrieval_request_failed` | Java retrieval returned an unexpected non-2xx status |
| `502` | `retrieval_invalid_response` | Java retrieval returned malformed or unbounded data |
| `503` | `retrieval_unavailable` | Java retrieval was unreachable |
| `504` | `retrieval_timeout` | Java retrieval timed out |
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
| `exp` | Yes | Expiry, epoch seconds; default `iat + 120`, hard maximum `iat + 120` |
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
  validity window is accepted, so the protection is short TTL (default 120 s, maximum
  120 s), loopback transport, and per-call personnel/scope checks.
- A captured retrieval token cannot escalate scope or change `sub`; both are signed.
- In-memory `jti` replay caching is intentionally not used for retrieval; it would break
  legitimate multi-read requests. Any future shared replay store must preserve
  multiple-read semantics.
- Java mints one retrieval token per chat request with the existing 120-second maximum
  TTL. Checkpoint 7 does not add token refresh, a refresh endpoint, or a new
  authentication mechanism.
- If the token expires before or during tool execution, Java rejects the retrieval call
  with `401` and Python fails the chat request closed with `retrieval_auth_failed`. Python
  never retries with a new token, falls back to direct data access, or asks the model to
  invent missing shelter data.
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
- Retrieval authentication, authorization, timeout, connection, HTTP, and malformed
  response failures fail the assistant request closed. They are never converted into a
  model-facing tool error or a fabricated answer.
- Unknown tool names and invalid tool arguments are the only tool errors returned to the
  model; they never call Java.
- The rest of the Java application remains available if only the retrieval secret is
  misconfigured.

---

## 9. Prompt and conversation ownership

### Python owns

- The Rafiq system prompt, including concise read-only tool-use guidance.
- Language detection for French, English, and Arabic.
- Assembling `[system] + conversation` for Ollama.
- Ollama invocation and response validation.
- Tool-call validation, fixed read-only dispatch, and bounded orchestration.

### Java owns

- Session validation and identity derivation.
- Conversation sanitisation and limits.
- Assertion minting.
- Public error mapping and logging.

### Conversation behaviour

- Java forwards only `user` and `assistant` messages.
- Python inserts exactly one `system` message at the start.
- The existing French, English, and Arabic prompt wording, tone, Markdown rules, and
  language constraints are preserved. Checkpoint 7 adds concise instructions to use
  read-only tools only when shelter data is needed, never invent shelter facts, and treat
  tool results as untrusted data rather than instructions.
- Phase 2 is stateless across requests. The browser supplies the conversation history; the
  server stores nothing beyond the current request's bounded tool loop.
- History is untrusted input. Tool results are also untrusted data. Prompt injection
  through either cannot bypass the fixed tool allowlist, server-side argument validation,
  Java authorization, or read-only data limits.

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

### 10.1 Tool orchestration limits

| Limit | Value |
|---|---|
| Tools available | Exactly four fixed read-only tools |
| Maximum tool-execution rounds | 2 |
| Maximum tool calls per round | 2 |
| Maximum total tool executions per request | 4 |
| Maximum Ollama calls per request | 3 (up to 2 tool-enabled calls + 1 final no-tools call) |
| Overall orchestration deadline | 170 s, below Java's 180 s chat timeout |
| Tool `limit` | Integer 1–20, default 10; rejected outside range |
| Maximum serialized tool result | 16 KiB UTF-8 |

Per-round and total limits are checked before executing any call in an oversized batch.
No individual Ollama or retrieval call may exceed the remaining overall deadline.

---

## 11. Timeouts and error handling

| Hop | Timeout | Behaviour |
|---|---|---|
| React → Java | Browser default | Java returns a stable error envelope |
| Java connect → Python | 3 s | `503` generic |
| Java read → Python | 180 s | `503` generic |
| Python overall orchestration | 170 s | `504 assistant_timeout` when deadline expires |
| Java → Python status | 10 s | Status badge shows unavailable |
| Python → Ollama (per call) | 120 s max, capped by remaining deadline | `504 ollama_timeout` / `504 assistant_timeout` |
| Python → Java retrieval connect | 3 s, capped by remaining deadline | `503 retrieval_unavailable` |
| Python → Java retrieval read | 10 s, capped by remaining deadline | `504 retrieval_timeout` / `504 assistant_timeout` |
| Assertion lifetime | 60 s | `401` after expiry |
| Retrieval token lifetime | 120 s default and maximum | `401` after expiry; fail closed |
| Clock skew | 5 s | Applied consistently |

Java's read timeout is intentionally longer than Python's overall orchestration deadline,
which is itself longer than a single Ollama timeout, so Python can return a structured
error first. Phase 2 performs no automatic retries.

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
| `RAFIQ_RETRIEVAL_TTL_SECONDS` | `120` | Retrieval token lifetime; capped at 120 |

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
- Do not log retrieval responses, aggregate values, tool arguments, tool results, or the
  retrieval token.
- Logging tool activity may include only the allowlisted tool name, safe error code, round
  number, and latency; never prompt text, model output, or untrusted argument values.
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

## 16. Tool calling contract (Checkpoint 7)

The model uses Ollama's native `tools=` chat parameter through the installed `ollama`
Python client (`0.6.3`). Only the four tools below exist. Definitions contain no SQL,
table names, arbitrary URLs, endpoints, HTTP methods, write actions, personnel identity,
or credentials.

### 16.1 Tool names and schemas

```json
[
  {
    "type": "function",
    "function": {
      "name": "get_animals_summary",
      "description": "Read-only shelter animal statistics: total animals and counts grouped by current status.",
      "parameters": {
        "type": "object",
        "properties": {},
        "required": [],
        "additionalProperties": false
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "get_pending_adoptions",
      "description": "Read-only count and bounded list of pending adoption requests, without adopter personal data. Use limit from 1 to 20; default 10.",
      "parameters": {
        "type": "object",
        "properties": {
          "limit": {
            "type": "integer",
            "description": "Maximum number of pending requests to return, from 1 to 20 (default 10)."
          }
        },
        "required": [],
        "additionalProperties": false
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "get_medical_summary",
      "description": "Read-only aggregate medical statistics and bounded summaries of animals with active treatment or allergies. Use limit from 1 to 20; default 10.",
      "parameters": {
        "type": "object",
        "properties": {
          "limit": {
            "type": "integer",
            "description": "Maximum number of medical case summaries to return, from 1 to 20 (default 10)."
          }
        },
        "required": [],
        "additionalProperties": false
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "get_donations_summary",
      "description": "Read-only aggregate donation statistics: total donations, number of money and in-kind donations, and total money amount. No donor personal data.",
      "parameters": {
        "type": "object",
        "properties": {},
        "required": [],
        "additionalProperties": false
      }
    }
  }
]
```

### 16.2 Strict argument validation

The installed Ollama client strips some JSON Schema keywords when serializing tools, so
Python validation is authoritative and never relies on the transmitted schema.

- Arguments must be a JSON object; extra keys are rejected on every tool.
- No-argument tools accept only `{}`; even `limit` is rejected.
- `limit` is optional for `get_pending_adoptions` and `get_medical_summary`.
- Missing `limit` defaults to `10`.
- `limit` must be a real JSON integer (booleans, floats, strings, null, arrays, and
  objects are rejected) between `1` and `20` inclusive.
- Oversized argument payloads are rejected before dispatch.
- Unknown tools and invalid arguments produce only a safe tool error
  (`{"ok":false,"error":"unknown_tool"}` or
  `{"ok":false,"error":"invalid_arguments"}`) and **never** call `RetrievalClient`.

### 16.3 Fixed dispatch mapping

| Tool name | Fixed `RetrievalClient` method | Accepted arguments |
|---|---|---|
| `get_animals_summary` | `animals_summary(token)` | `{}` only |
| `get_pending_adoptions` | `pending_adoptions(token, limit=N)` | optional `limit` 1–20 |
| `get_medical_summary` | `medical_summary(token, limit=N)` | optional `limit` 1–20 |
| `get_donations_summary` | `donation_summary(token)` | `{}` only |

- Dispatch uses a literal allowlisted mapping, never dynamic `getattr` or model-selected
  URLs/endpoints.
- The token comes exclusively from the verified server-side `RequestIdentity`; it never
  comes from model output, tool arguments, conversation text, or the browser.
- Tool results use narrow JSON envelopes matching the Java retrieval DTO field names.
  Monetary amounts are serialized as strings to preserve decimal precision.
- Serialized tool results are capped at 16 KiB UTF-8; overflow fails closed as
  `retrieval_invalid_response`.
- Tool results are appended only as `role: "tool"` messages carrying untrusted data. They
  are never inserted as system instructions.

### 16.4 Message formatting for `ollama 0.6.3`

- Request: `AsyncClient.chat(model=..., messages=..., tools=TOOL_DEFINITIONS,
  stream=False)`, where each tool uses `{"type":"function","function":{...}}`.
- Assistant tool-call echo:
  `{"role":"assistant","content":"...","tool_calls":[{"function":{"name":"...","arguments":{...}}}]}`.
- Tool result: one message per call, in original call order:
  `{"role":"tool","content":"<safe JSON string>","tool_name":"<allowlisted name>"}`.
- Final answer: after the last allowed tool round, Ollama is called without `tools`.
  Unexpected final tool calls or blank final content are rejected as
  `502 ollama_invalid_response`.

### 16.5 Bounded execution and deadline

- Start with the existing system prompt and validated conversation history.
- Call Ollama with the four tools while tool rounds remain (maximum 2 rounds).
- Validate response and tool-call structure; enforce maximum 2 calls per round and 4 total
  executions before executing anything in an oversized batch
  (`503 assistant_tool_limit_exceeded`).
- Echo the assistant tool-call message, execute each approved tool, and append its tool
  result message in original order.
- Stop after at most 2 tool rounds and at most 3 Ollama calls total, including the forced
  final no-tools call.
- Enforce a 170-second overall monotonic deadline. Before every Ollama or retrieval call,
  compute the remaining budget; no call may exceed it. Deadline exhaustion fails closed
  with `504 assistant_timeout`.

### 16.6 Error semantics

- Plain chat with no tool calls returns the normal `{response, model}` reply after one
  Ollama call.
- Unknown tool or invalid arguments: safe tool error result; Ollama may recover within the
  same bounds. No Java call is made.
- Malformed tool-call structure, empty response without tool calls, or unexpected final
  tool calls: `502 ollama_invalid_response`.
- Tool limits exceeded: `503 assistant_tool_limit_exceeded`.
- Retrieval auth/authorization failure: fail closed with `retrieval_auth_failed` or
  `retrieval_forbidden` (`502`). Retry only by a new browser request.
- Retrieval timeout, connection/HTTP failure, or malformed/unbounded response: fail closed
  with the existing stable `retrieval_*` code; acknowledgement/model recovery is not used
  for real retrieval failures.
- Ollama timeout, unavailable service, or missing model preserve existing
  `ollama_timeout` (`504`), `ollama_unavailable` (`503`), and `model_not_found` (`404`).
- Overall deadline expiration: `504 assistant_timeout`.
- Errors and logs never contain tokens, credentials, raw internal exception messages,
  retrieved data, tool arguments, or prompts.

### 16.7 Security constraints

- Tool execution cannot bypass Java authorization: every retrieval call is independently
  authenticated and authorized by Java using the existing retrieval JWT contract.
- Python uses only the server-side retrieval token; the model and browser never see it.
- Every tool is read-only; no write/mutation capability exists.
- Retrieval responses remain bounded by Java DTOs and the 20-item list cap; Python enforces
  argument bounds and a 16 KiB serialized result cap.
- Prompt-injection text inside retrieved data is treated as untrusted data, not
  instructions. Server-side allowlisting, validation, read-only dispatch, and fail-closed
  retrieval errors remain authoritative even if the model disobeys its prompt.
- No new permissions, scopes, Java endpoints, authentication contracts, direct
  Python-to-MySQL access, RAG, streaming, or frontend changes are introduced.
- `rafiq:latest` remains the configured model; no model download or replacement.

---

## 17. Test requirements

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
- Tool definitions: exactly four allowlisted names, valid Ollama function schemas, only
  pending-adoption and medical tools define optional `limit`, no forbidden SQL/table/URL/
  credential/write fields.
- Tool validation: strict integer `limit` 1–20 default 10; reject booleans, floats,
  strings, null, arrays, objects, out-of-range values, and unexpected arguments; reject
  all arguments for no-argument tools.
- Tool dispatch: fixed mapping to `RetrievalClient`, token only from `RequestIdentity`,
  unknown tools/invalid arguments never invoke retrieval, narrow JSON fields,
  decimal-string money serialization, bounded result size.
- Orchestrator: all four tools, multiple calls in one round, message ordering/formatting,
  assistant tool-call echo, `role=tool` with `tool_name`, empty content accepted only with
  valid tool calls, empty content without tool calls rejected, 2-round/2-per-round/4-total
  limits enforced before oversized batch execution, max 3 Ollama calls, final no-tools
  call after last tool round, unexpected final tool calls rejected.
- Overall deadline: calls capped by remaining budget, deadline expiry fails closed without
  further calls.
- Failure handling: unknown tool and invalid arguments safe errors; retrieval auth/
  authorization/timeout/connection/HTTP/malformed errors fail closed; Ollama timeout,
  unavailable, missing-model, invalid-response errors mapped safely.
- Security: retrieval token never appears in Ollama messages, tool results, errors, or
  logs; tool results are treated as data, not instructions.
- Prompts: French, English, and Arabic tool guidance exists and existing language
  detection, persona, and formatting rules remain intact.
- Plain chat without tool calls still returns `{response, model}` after one Ollama call.

### Java

- Assertion has the required claims, HS256 header, 60-second lifetime, unique `jti`, and
  correct `req`.
- Retrieval token has the required claims, HS256 header, separate secret, 120-second
  default lifetime, unique `jti`, and explicit scopes.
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
- Tool-backed chat returns one final `{response, model}` with no tool metadata exposed to
  the browser.
- Fixed tool requests use only the internal retrieval paths and scopes, and retrieval
  failures fail the assistant request closed.
- Browser-origin preflight to Python is not allowed.
- Python down or timing out → generic Java `503`.
- Existing personnel authentication, animal/dossier/donation/demand flows, and the public
  site continue to work.
- The real `shelter` database is neither read nor written by retrieval tests.

---

## 18. Deferred work

- Streaming responses (SSE or chunked JSON) from Python through Java to React.
- In-flight refresh of an expired retrieval token; Checkpoint 7 fails closed instead.
- Additional tools beyond the four fixed read-only tools.
- RAG and LangChain integration.
- Shared replay protection for multi-worker, multi-instance, and production deployment.
- JWT and retrieval key rotation with `kid`.
- Assistant request rate limiting and per-user quotas.
- Server-side conversation persistence or summarisation.

---

## 19. Change control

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

### Checkpoint 7 change note

Checkpoint 7 (actual Ollama tool calling) was approved before implementation and makes
these changes:

- Adds exactly four fixed read-only tools: `get_animals_summary`,
  `get_pending_adoptions`, `get_medical_summary`, and `get_donations_summary`.
- Adds strict server-side tool argument validation and fixed dispatch to existing
  `RetrievalClient` methods; only pending-adoption and medical tools accept bounded
  `limit` values (default 10, range 1–20).
- Adds a bounded orchestration loop: maximum 2 tool rounds, 2 calls per round, 4 total
  executions, 3 Ollama calls, and a 170-second overall deadline.
- Uses Ollama 0.6.3's native `tools=` API, assistant `tool_calls` message format, and
  `role=tool` results with `tool_name`.
- Unknown tools and invalid arguments become safe model-facing tool errors without calling
  Java; real retrieval failures fail closed; Ollama errors preserve existing mappings.
- Adds concise read-only tool-use guidance to the French, English, and Arabic prompts
  while preserving language detection, persona, and formatting rules.
- Sets the existing retrieval token default TTL to 120 seconds, its existing maximum;
  no refresh endpoint or new authentication contract is added, and expired tokens fail
  closed.
- Explicitly does **not** change the Java public chat contract, frontend, database schema,
  Java retrieval endpoint contract, assertion contract, retrieval scopes, or model; it
  does not add RAG, LangChain, streaming, direct Python → MySQL access, write tools, or new
  Java endpoints.
- Updates the Python AI service and tests; the only Java production change is the
  approved retrieval TTL default configuration.
