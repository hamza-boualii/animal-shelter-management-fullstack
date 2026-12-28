package tn.enicarthage.shelter.security;

import java.time.Instant;
import java.util.Set;

/** Verified identity and authorization data extracted from a retrieval token. */
public record RetrievalClaims(
        int personnelId,
        Set<String> scopes,
        String jti,
        Instant issuedAt,
        Instant expiresAt
) {
}
