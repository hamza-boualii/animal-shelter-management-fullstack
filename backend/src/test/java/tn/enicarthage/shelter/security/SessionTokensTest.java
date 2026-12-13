package tn.enicarthage.shelter.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.time.Instant;
import java.util.regex.Pattern;

import org.junit.jupiter.api.Test;

public class SessionTokensTest {

    private static final Pattern URL_SAFE = Pattern.compile("[A-Za-z0-9_-]+");
    private static final Pattern HEX_64 = Pattern.compile("[0-9a-f]{64}");

    @Test
    void generatedTokenIsUrlSafeAndExpectedLength() {
        String token = SessionTokens.generate();

        assertEquals(43, token.length());
        assertTrue(URL_SAFE.matcher(token).matches());
    }

    @Test
    void generatedTokensAreUnique() {
        assertNotEquals(SessionTokens.generate(), SessionTokens.generate());
    }

    @Test
    void hashIsLowercaseSha256Hex() {
        String hash = SessionTokens.hash("a-test-token");

        assertEquals(64, hash.length());
        assertTrue(HEX_64.matcher(hash).matches());
    }

    @Test
    void hashIsDeterministic() {
        assertEquals(SessionTokens.hash("a-test-token"), SessionTokens.hash("a-test-token"));
        assertNotEquals(SessionTokens.hash("a-test-token"), SessionTokens.hash("another-token"));
    }

    @Test
    void expiryIsExactlyEightHours() {
        Instant now = Instant.parse("2026-01-01T00:00:00Z");
        assertEquals(now.plus(Duration.ofHours(8)), SessionTokens.expiryFrom(now));
    }

    @Test
    void utcExpiryIsEightHoursAfterSuppliedInstant() {
        var now = java.time.LocalDateTime.parse("2026-01-01T00:00:00");
        assertEquals(Duration.ofHours(8), Duration.between(now, SessionTokens.expiryFromUtc(now)));
    }
}
