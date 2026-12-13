package tn.enicarthage.shelter.security;

import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;

import javax.crypto.SecretKey;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import tn.enicarthage.shelter.config.AssistantConfig;

/**
 * Mints the short-lived delegated assertion Java uses to authenticate to the
 * Python AI service. This token is not a personnel session and must never be
 * sent to the browser.
 */
public final class InternalAssertionService {

    public static final String ISSUER = "rafiq-java";
    public static final String AUDIENCE = "rafiq-ai-service";
    public static final String ROLE = "PERSONNEL";
    public static final int MIN_SECRET_BYTES = 32;
    public static final long MAX_TTL_SECONDS = 120;

    private static final int JTI_BYTES = 16;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final SecretKey key;
    private final long ttlSeconds;

    public InternalAssertionService(byte[] secret, long ttlSeconds) {
        if (secret == null || secret.length < MIN_SECRET_BYTES) {
            throw new IllegalArgumentException(
                    "Le secret interne doit contenir au moins 32 octets.");
        }
        if (ttlSeconds <= 0 || ttlSeconds > MAX_TTL_SECONDS) {
            throw new IllegalArgumentException(
                    "La duree de validite doit etre comprise entre 1 et 120 secondes.");
        }
        this.key = Keys.hmacShaKeyFor(secret);
        this.ttlSeconds = ttlSeconds;
    }

    public static InternalAssertionService fromEnvironment() {
        byte[] secret = decodeSecret(AssistantConfig.assertionSecret());
        return new InternalAssertionService(secret, AssistantConfig.assertionTtlSeconds());
    }

    public static byte[] decodeSecret(String encoded) {
        if (encoded == null || encoded.isBlank()) {
            throw new IllegalArgumentException("Le secret interne est obligatoire.");
        }
        byte[] decoded;
        try {
            decoded = Base64.getUrlDecoder().decode(encoded.trim());
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Le secret interne est invalide.", e);
        }
        if (decoded.length < MIN_SECRET_BYTES) {
            throw new IllegalArgumentException(
                    "Le secret interne doit contenir au moins 32 octets.");
        }
        return decoded;
    }

    public String mint(int personnelId, byte[] requestBody) {
        return mint(personnelId, requestBody, Instant.now());
    }

    public String mint(int personnelId, byte[] requestBody, Instant issuedAt) {
        if (personnelId <= 0) {
            throw new IllegalArgumentException("Identifiant du personnel invalide.");
        }
        if (requestBody == null) {
            throw new IllegalArgumentException("Le corps de la requete est obligatoire.");
        }
        if (issuedAt == null) {
            throw new IllegalArgumentException("La date d'emission est obligatoire.");
        }

        Instant expiry = issuedAt.plusSeconds(ttlSeconds);
        return Jwts.builder()
                .header()
                    .type("JWT")
                .and()
                .issuer(ISSUER)
                .audience().add(AUDIENCE).and()
                .subject(Integer.toString(personnelId))
                .claim("role", ROLE)
                .issuedAt(Date.from(issuedAt))
                .expiration(Date.from(expiry))
                .id(newJti())
                .claim("req", requestDigest(requestBody))
                .signWith(key, Jwts.SIG.HS256)
                .compact();
    }

    public static String requestDigest(byte[] requestBody) {
        if (requestBody == null) {
            throw new IllegalArgumentException("Le corps de la requete est obligatoire.");
        }
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(requestBody);
            return Base64.getUrlEncoder().withoutPadding().encodeToString(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 indisponible.", e);
        }
    }

    private static String newJti() {
        byte[] bytes = new byte[JTI_BYTES];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
