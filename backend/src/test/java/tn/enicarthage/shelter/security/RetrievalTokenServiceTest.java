package tn.enicarthage.shelter.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;

import javax.crypto.SecretKey;

import org.junit.jupiter.api.Test;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jws;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

public class RetrievalTokenServiceTest {

    private static final byte[] SECRET = "0123456789abcdef0123456789abcdef"
            .getBytes(StandardCharsets.UTF_8);
    private static final Instant NOW = Instant.now().truncatedTo(ChronoUnit.SECONDS);

    private final RetrievalTokenService service =
            new RetrievalTokenService(SECRET, 60);

    @Test
    void mintedTokenHasRequiredClaimsAndHs256Header() {
        String token = service.mint(42, RetrievalScopes.ASSISTANT_READ, NOW);

        SecretKey key = Keys.hmacShaKeyFor(SECRET);
        Jws<Claims> jws = Jwts.parser()
                .verifyWith(key)
                .build()
                .parseSignedClaims(token);

        assertEquals("HS256", jws.getHeader().getAlgorithm());
        assertEquals("JWT", jws.getHeader().getType());
        assertEquals("rafiq-java", jws.getPayload().getIssuer());
        assertEquals(Set.of("rafiq-java-retrieval"), jws.getPayload().getAudience());
        assertEquals("42", jws.getPayload().getSubject());
        assertEquals("PERSONNEL", jws.getPayload().get("role", String.class));
        assertEquals(
                String.join(" ", new TreeSet<>(RetrievalScopes.ASSISTANT_READ)),
                jws.getPayload().get("scope", String.class));
        assertEquals(NOW.getEpochSecond(),
                jws.getPayload().getIssuedAt().toInstant().getEpochSecond());
        assertEquals(NOW.plusSeconds(60).getEpochSecond(),
                jws.getPayload().getExpiration().toInstant().getEpochSecond());
    }

    @Test
    void jtiIs128BitUrlSafeAndUnique() {
        String first = parse(service.mint(7, RetrievalScopes.ASSISTANT_READ, NOW)).getId();
        String second = parse(service.mint(7, RetrievalScopes.ASSISTANT_READ, NOW)).getId();

        assertTrue(first.matches("[A-Za-z0-9_-]{22}"));
        assertNotEquals(first, second);
    }

    @Test
    void scopesAreDeduplicatedAndSorted() {
        String scope = RetrievalTokenService.normaliseScopes(List.of(
                RetrievalScopes.MEDICAL_READ,
                RetrievalScopes.ANIMALS_READ,
                RetrievalScopes.MEDICAL_READ));

        assertEquals(RetrievalScopes.ANIMALS_READ + " " + RetrievalScopes.MEDICAL_READ,
                scope);
    }

    @Test
    void mintRejectsInvalidPersonnelAndScopes() {
        assertThrows(IllegalArgumentException.class,
                () -> service.mint(0, RetrievalScopes.ASSISTANT_READ, NOW));
        assertThrows(IllegalArgumentException.class,
                () -> service.mint(-1, RetrievalScopes.ASSISTANT_READ, NOW));
        assertThrows(IllegalArgumentException.class,
                () -> service.mint(1, null, NOW));
        assertThrows(IllegalArgumentException.class,
                () -> service.mint(1, List.of(), NOW));
        assertThrows(IllegalArgumentException.class,
                () -> service.mint(1, List.of("Animals.Read"), NOW));
        assertThrows(IllegalArgumentException.class,
                () -> service.mint(1, List.of("shelter.admin.read"), NOW));
        assertThrows(IllegalArgumentException.class,
                () -> service.mint(1, RetrievalScopes.ASSISTANT_READ, null));
    }

    @Test
    void tooManyScopesAreRejected() {
        List<String> scopes = new ArrayList<>();
        for (int i = 0; i < RetrievalTokenService.MAX_SCOPES + 1; i++) {
            scopes.add("scope" + i + ".read");
        }

        assertThrows(IllegalArgumentException.class,
                () -> RetrievalTokenService.normaliseScopes(scopes));
    }

    @Test
    void constructorRejectsShortSecretAndInvalidTtl() {
        assertThrows(IllegalArgumentException.class,
                () -> new RetrievalTokenService(new byte[31], 60));
        assertThrows(IllegalArgumentException.class,
                () -> new RetrievalTokenService(null, 60));
        assertThrows(IllegalArgumentException.class,
                () -> new RetrievalTokenService(SECRET, 0));
        assertThrows(IllegalArgumentException.class,
                () -> new RetrievalTokenService(SECRET, 121));
    }

    @Test
    void secretMustDecodeToAtLeast32Bytes() {
        String shortSecret = Base64.getUrlEncoder().withoutPadding()
                .encodeToString("short".getBytes(StandardCharsets.UTF_8));

        assertThrows(IllegalArgumentException.class,
                () -> RetrievalTokenService.decodeSecret(shortSecret));
        assertThrows(IllegalArgumentException.class,
                () -> RetrievalTokenService.decodeSecret("!!!!"));
        assertThrows(IllegalArgumentException.class,
                () -> RetrievalTokenService.decodeSecret(""));
    }

    @Test
    void validSecretIsDecoded() {
        String encoded = Base64.getUrlEncoder().withoutPadding().encodeToString(SECRET);

        assertTrue(java.util.Arrays.equals(SECRET,
                RetrievalTokenService.decodeSecret(encoded)));
    }

    private Claims parse(String token) {
        SecretKey key = Keys.hmacShaKeyFor(SECRET);
        return Jwts.parser()
                .verifyWith(key)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }
}
