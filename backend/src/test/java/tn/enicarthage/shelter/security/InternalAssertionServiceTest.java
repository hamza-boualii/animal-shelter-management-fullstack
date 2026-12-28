package tn.enicarthage.shelter.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;

import javax.crypto.SecretKey;

import org.junit.jupiter.api.Test;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jws;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

public class InternalAssertionServiceTest {

    private static final byte[] SECRET = "0123456789abcdef0123456789abcdef"
            .getBytes(StandardCharsets.UTF_8);
    private static final Instant NOW = Instant.now().truncatedTo(ChronoUnit.SECONDS);
    private static final byte[] BODY = "{\"messages\":[{\"role\":\"user\",\"content\":\"Bonjour\"}]}"
            .getBytes(StandardCharsets.UTF_8);

    private final InternalAssertionService service =
            new InternalAssertionService(SECRET, 60);

    @Test
    void mintedAssertionHasRequiredClaimsAndHs256Header() {
        String token = service.mint(42, BODY, NOW);

        SecretKey key = Keys.hmacShaKeyFor(SECRET);
        Jws<Claims> jws = Jwts.parser().verifyWith(key).build().parseSignedClaims(token);

        assertEquals("HS256", jws.getHeader().getAlgorithm());
        assertEquals("JWT", jws.getHeader().getType());
        assertEquals("rafiq-java", jws.getPayload().getIssuer());
        assertEquals(java.util.Set.of("rafiq-ai-service"), jws.getPayload().getAudience());
        assertEquals("42", jws.getPayload().getSubject());
        assertEquals("PERSONNEL", jws.getPayload().get("role", String.class));
        assertEquals(NOW.getEpochSecond(), jws.getPayload().getIssuedAt().toInstant().getEpochSecond());
        assertEquals(NOW.plusSeconds(60).getEpochSecond(),
                jws.getPayload().getExpiration().toInstant().getEpochSecond());
    }

    @Test
    void reqBindsTheExactBodyBytes() {
        String token = service.mint(7, BODY, NOW);
        Claims claims = parse(token);

        assertEquals(InternalAssertionService.requestDigest(BODY),
                claims.get("req", String.class));
    }

    @Test
    void jtiIs128BitUrlSafeAndUnique() {
        String first = parse(service.mint(7, BODY, NOW)).getId();
        String second = parse(service.mint(7, BODY, NOW)).getId();

        assertTrue(first.matches("[A-Za-z0-9_-]{22}"));
        assertNotEquals(first, second);
    }

    @Test
    void lifetimeIsExactlyConfigured() {
        Claims claims = parse(service.mint(7, BODY, NOW));

        long issuedAt = claims.getIssuedAt().toInstant().getEpochSecond();
        long expiresAt = claims.getExpiration().toInstant().getEpochSecond();
        assertEquals(60, expiresAt - issuedAt);
    }

    @Test
    void requestDigestIsBase64UrlSha256WithoutPadding() {
        String digest = InternalAssertionService.requestDigest(BODY);

        assertEquals(43, digest.length());
        assertTrue(digest.matches("[A-Za-z0-9_-]{43}"));
    }

    @Test
    void secretMustDecodeToAtLeast32Bytes() {
        String shortSecret = Base64.getUrlEncoder().withoutPadding()
                .encodeToString("short".getBytes(StandardCharsets.UTF_8));

        assertThrows(IllegalArgumentException.class,
                () -> InternalAssertionService.decodeSecret(shortSecret));
        assertThrows(IllegalArgumentException.class,
                () -> InternalAssertionService.decodeSecret("!!!!"));
        assertThrows(IllegalArgumentException.class,
                () -> InternalAssertionService.decodeSecret(""));
    }

    @Test
    void validSecretIsDecoded() {
        String encoded = Base64.getUrlEncoder().withoutPadding().encodeToString(SECRET);

        assertEquals(new String(SECRET, StandardCharsets.UTF_8),
                new String(InternalAssertionService.decodeSecret(encoded), StandardCharsets.UTF_8));
    }

    @Test
    void constructorRejectsShortSecretAndInvalidTtl() {
        assertThrows(IllegalArgumentException.class,
                () -> new InternalAssertionService(new byte[31], 60));
        assertThrows(IllegalArgumentException.class,
                () -> new InternalAssertionService(null, 60));
        assertThrows(IllegalArgumentException.class,
                () -> new InternalAssertionService(SECRET, 0));
        assertThrows(IllegalArgumentException.class,
                () -> new InternalAssertionService(SECRET, 121));
    }

    @Test
    void mintRejectsInvalidPersonnelAndBody() {
        assertThrows(IllegalArgumentException.class, () -> service.mint(0, BODY, NOW));
        assertThrows(IllegalArgumentException.class, () -> service.mint(-1, BODY, NOW));
        assertThrows(IllegalArgumentException.class, () -> service.mint(1, null, NOW));
        assertThrows(IllegalArgumentException.class, () -> service.mint(1, BODY, null));
    }

    @Test
    void issuedAtAndExpiryUseEpochSeconds() {
        Instant issuedAt = Instant.ofEpochSecond(Instant.now().getEpochSecond() - 10);
        Claims claims = parse(service.mint(1, BODY, issuedAt));

        assertEquals(issuedAt.getEpochSecond(), claims.getIssuedAt().toInstant().getEpochSecond());
        assertEquals(issuedAt.plusSeconds(60).getEpochSecond(),
                claims.getExpiration().toInstant().getEpochSecond());
    }

    private Claims parse(String token) {
        return Jwts.parser()
                .verifyWith(Keys.hmacShaKeyFor(SECRET))
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }
}
