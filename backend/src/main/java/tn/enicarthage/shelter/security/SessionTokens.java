package tn.enicarthage.shelter.security;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.HexFormat;

/**
 * Opaque personnel session tokens. The raw token is returned to the client
 * once; only its SHA-256 hash is stored server-side.
 */
public final class SessionTokens {

    public static final int TOKEN_BYTES = 32;
    public static final Duration SESSION_TTL = Duration.ofHours(8);

    private static final SecureRandom RANDOM = new SecureRandom();

    private SessionTokens() {
    }

    public static String generate() {
        byte[] bytes = new byte[TOKEN_BYTES];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    public static String hash(String token) {
        if (token == null || token.isBlank()) {
            throw new IllegalArgumentException("Le jeton de session est obligatoire.");
        }
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hashed = digest.digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hashed);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 indisponible.", e);
        }
    }

    public static Instant expiryFrom(Instant now) {
        return now.plus(SESSION_TTL);
    }

    public static LocalDateTime nowUtc() {
        return LocalDateTime.now(ZoneOffset.UTC);
    }

    public static LocalDateTime expiryUtc() {
        return nowUtc().plus(SESSION_TTL);
    }

    public static LocalDateTime expiryFromUtc(LocalDateTime nowUtc) {
        return nowUtc.plus(SESSION_TTL);
    }
}
