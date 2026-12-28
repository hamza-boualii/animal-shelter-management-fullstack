package tn.enicarthage.shelter.security;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.Collection;
import java.util.Date;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.TreeSet;
import java.util.regex.Pattern;

import javax.crypto.SecretKey;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import tn.enicarthage.shelter.config.RetrievalConfig;

/**
 * Mints the short-lived token Python presents when it calls Java's internal
 * read-only retrieval endpoints.
 *
 * <p>This token is distinct from the Java-to-Python assertion: it has a
 * different audience ({@code rafiq-java-retrieval}) and a different signing
 * secret. It is never sent to the browser or to the language model.</p>
 */
public final class RetrievalTokenService {

    public static final String ISSUER = "rafiq-java";
    public static final String AUDIENCE = "rafiq-java-retrieval";
    public static final String ROLE = "PERSONNEL";
    public static final int MIN_SECRET_BYTES = 32;
    public static final long MAX_TTL_SECONDS = 120;
    public static final int MAX_SCOPES = 16;
    public static final int MAX_SCOPE_CHARS = 512;

    private static final int JTI_BYTES = 16;
    private static final Pattern SCOPE_PATTERN =
            Pattern.compile("[a-z][a-z0-9_]*(?:\\.[a-z][a-z0-9_]*)*");
    private static final int MAX_SCOPE_TOKEN_CHARS = 64;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final SecretKey key;
    private final long ttlSeconds;

    public RetrievalTokenService(byte[] secret, long ttlSeconds) {
        if (secret == null || secret.length < MIN_SECRET_BYTES) {
            throw new IllegalArgumentException(
                    "Le secret de recuperation doit contenir au moins 32 octets.");
        }
        if (ttlSeconds <= 0 || ttlSeconds > MAX_TTL_SECONDS) {
            throw new IllegalArgumentException(
                    "La duree de validite doit etre comprise entre 1 et 120 secondes.");
        }
        this.key = Keys.hmacShaKeyFor(secret);
        this.ttlSeconds = ttlSeconds;
    }

    public static RetrievalTokenService fromEnvironment() {
        byte[] secret = decodeSecret(RetrievalConfig.retrievalSecret());
        return new RetrievalTokenService(secret, RetrievalConfig.retrievalTtlSeconds());
    }

    public static byte[] decodeSecret(String encoded) {
        if (encoded == null || encoded.isBlank()) {
            throw new IllegalArgumentException(
                    "Le secret de recuperation est obligatoire.");
        }
        byte[] decoded;
        try {
            decoded = Base64.getUrlDecoder().decode(encoded.trim());
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException(
                    "Le secret de recuperation est invalide.", e);
        }
        if (decoded.length < MIN_SECRET_BYTES) {
            throw new IllegalArgumentException(
                    "Le secret de recuperation doit contenir au moins 32 octets.");
        }
        return decoded;
    }

    public String mint(int personnelId, Collection<String> scopes) {
        return mint(personnelId, scopes, Instant.now());
    }

    public String mint(int personnelId, Collection<String> scopes, Instant issuedAt) {
        if (personnelId <= 0) {
            throw new IllegalArgumentException("Identifiant du personnel invalide.");
        }
        if (issuedAt == null) {
            throw new IllegalArgumentException("La date d'emission est obligatoire.");
        }
        String scopeClaim = normaliseScopes(scopes);

        Instant expiry = issuedAt.plusSeconds(ttlSeconds);
        return Jwts.builder()
                .header()
                    .type("JWT")
                .and()
                .issuer(ISSUER)
                .audience().add(AUDIENCE).and()
                .subject(Integer.toString(personnelId))
                .claim("role", ROLE)
                .claim("scope", scopeClaim)
                .issuedAt(Date.from(issuedAt))
                .expiration(Date.from(expiry))
                .id(newJti())
                .signWith(key, Jwts.SIG.HS256)
                .compact();
    }

    /**
     * Normalises a scope collection into the space-separated claim value.
     * Duplicates are removed and the result is sorted for deterministic tokens.
     */
    public static String normaliseScopes(Collection<String> scopes) {
        if (scopes == null || scopes.isEmpty()) {
            throw new IllegalArgumentException("Au moins une portee est obligatoire.");
        }

        Set<String> unique = new LinkedHashSet<>();
        for (String scope : scopes) {
            if (scope == null
                    || scope.length() > MAX_SCOPE_TOKEN_CHARS
                    || !SCOPE_PATTERN.matcher(scope).matches()
                    || !RetrievalScopes.isKnown(scope)) {
                throw new IllegalArgumentException("Portee de recuperation invalide.");
            }
            unique.add(scope);
        }
        if (unique.size() > MAX_SCOPES) {
            throw new IllegalArgumentException("Trop de portees de recuperation.");
        }

        String claim = String.join(" ", new TreeSet<>(unique));
        if (claim.length() > MAX_SCOPE_CHARS) {
            throw new IllegalArgumentException("Portees de recuperation trop longues.");
        }
        return claim;
    }

    private static String newJti() {
        byte[] bytes = new byte[JTI_BYTES];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
