package tn.enicarthage.shelter.security;

import java.time.Instant;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.regex.Pattern;

import javax.crypto.SecretKey;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jws;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

/**
 * Verifies retrieval tokens presented by the Python AI service.
 *
 * <p>Every internal retrieval request is authenticated independently. A token
 * is accepted only when its signature, issuer, audience, role, lifetime, and
 * scope claim are valid. The personnel identity is taken from {@code sub}; no
 * identity supplied by the caller is trusted.</p>
 */
public final class RetrievalTokenVerifier {

    public static final int MIN_SECRET_BYTES = 32;
    public static final int MAX_SUBJECT_LENGTH = 20;
    public static final int MAX_JTI_LENGTH = 128;
    public static final int MAX_SCOPES = 16;
    public static final int MAX_SCOPE_CHARS = 512;

    private static final Pattern SCOPE_PATTERN =
            Pattern.compile("[a-z][a-z0-9_]*(?:\\.[a-z][a-z0-9_]*)*");
    private static final int MAX_SCOPE_TOKEN_CHARS = 64;

    private final SecretKey key;
    private final String issuer;
    private final String audience;
    private final long leewaySeconds;
    private final long maxTtlSeconds;

    public RetrievalTokenVerifier(byte[] secret, long leewaySeconds,
            long maxTtlSeconds) {
        if (secret == null || secret.length < MIN_SECRET_BYTES) {
            throw new IllegalArgumentException(
                    "Le secret de recuperation doit contenir au moins 32 octets.");
        }
        if (leewaySeconds < 0) {
            throw new IllegalArgumentException("La tolerance d'horloge est invalide.");
        }
        if (maxTtlSeconds <= 0 || maxTtlSeconds > RetrievalTokenService.MAX_TTL_SECONDS) {
            throw new IllegalArgumentException(
                    "La duree de validite maximale est invalide.");
        }
        this.key = Keys.hmacShaKeyFor(secret);
        this.issuer = RetrievalTokenService.ISSUER;
        this.audience = RetrievalTokenService.AUDIENCE;
        this.leewaySeconds = leewaySeconds;
        this.maxTtlSeconds = maxTtlSeconds;
    }

    public RetrievalClaims verify(String token) {
        String compact = token == null ? "" : token.trim();
        if (compact.isEmpty()) {
            throw rejected();
        }

        Jws<Claims> jws;
        try {
            jws = Jwts.parser()
                    .verifyWith(key)
                    .requireIssuer(issuer)
                    .requireAudience(audience)
                    .clockSkewSeconds(leewaySeconds)
                    .build()
                    .parseSignedClaims(compact);
        } catch (JwtException | IllegalArgumentException e) {
            throw rejected();
        }

        if (!"HS256".equals(jws.getHeader().getAlgorithm())) {
            throw rejected();
        }
        String type = jws.getHeader().getType();
        if (type != null && !"JWT".equals(type)) {
            throw rejected();
        }

        try {
            return validateClaims(jws.getPayload());
        } catch (SecurityException e) {
            throw e;
        } catch (RuntimeException e) {
            // Wrong claim types or malformed date claims must fail as 401, not 500.
            throw rejected();
        }
    }

    private RetrievalClaims validateClaims(Claims claims) {
        Object role = claims.get("role");
        if (!(role instanceof String roleText)
                || !RetrievalTokenService.ROLE.equals(roleText)) {
            throw rejected();
        }

        int personnelId = parseSubject(claims.getSubject());
        String jti = claims.getId();
        if (jti == null || jti.isBlank() || jti.length() > MAX_JTI_LENGTH) {
            throw rejected();
        }

        if (claims.getIssuedAt() == null || claims.getExpiration() == null) {
            throw rejected();
        }
        Instant issuedAt = claims.getIssuedAt().toInstant();
        Instant expiresAt = claims.getExpiration().toInstant();

        long now = Instant.now().getEpochSecond();
        long issued = issuedAt.getEpochSecond();
        long expires = expiresAt.getEpochSecond();
        if (issued > now + leewaySeconds) {
            throw rejected();
        }
        if (expires <= now - leewaySeconds) {
            throw rejected();
        }
        long ttl = expires - issued;
        if (ttl <= 0 || ttl > maxTtlSeconds) {
            throw rejected();
        }

        Object scopeClaim = claims.get("scope");
        if (!(scopeClaim instanceof String scopeText)) {
            throw rejected();
        }
        Set<String> scopes = parseScopes(scopeText);
        return new RetrievalClaims(personnelId, scopes, jti, issuedAt, expiresAt);
    }

    private static int parseSubject(String subject) {
        if (subject == null
                || subject.isBlank()
                || subject.length() > MAX_SUBJECT_LENGTH
                || !subject.chars().allMatch(Character::isDigit)) {
            throw rejected();
        }
        int id;
        try {
            id = Integer.parseInt(subject);
        } catch (NumberFormatException e) {
            throw rejected();
        }
        if (id <= 0) {
            throw rejected();
        }
        return id;
    }

    private static Set<String> parseScopes(String value) {
        if (value == null || value.isBlank() || value.length() > MAX_SCOPE_CHARS) {
            throw rejected();
        }
        String[] parts = value.trim().split("\\s+");
        if (parts.length == 0 || parts.length > MAX_SCOPES) {
            throw rejected();
        }
        Set<String> scopes = new LinkedHashSet<>();
        for (String part : parts) {
            if (part.length() > MAX_SCOPE_TOKEN_CHARS
                    || !SCOPE_PATTERN.matcher(part).matches()
                    || !RetrievalScopes.isKnown(part)) {
                throw rejected();
            }
            scopes.add(part);
        }
        return Collections.unmodifiableSet(scopes);
    }

    private static SecurityException rejected() {
        return new SecurityException("Authentification requise.");
    }
}
