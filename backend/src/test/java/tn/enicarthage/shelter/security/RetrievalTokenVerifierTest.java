package tn.enicarthage.shelter.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Date;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import javax.crypto.SecretKey;

import org.junit.jupiter.api.Test;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

public class RetrievalTokenVerifierTest {

    private static final byte[] SECRET = "0123456789abcdef0123456789abcdef"
            .getBytes(StandardCharsets.UTF_8);
    private static final byte[] OTHER_SECRET = "fedcba9876543210fedcba9876543210"
            .getBytes(StandardCharsets.UTF_8);

    private final RetrievalTokenVerifier verifier =
            new RetrievalTokenVerifier(SECRET, 5, 120);

    @Test
    void validTokenIsAcceptedWithItsClaims() {
        RetrievalClaims claims = verifier.verify(token(baseClaims(Instant.now(), 60)));

        assertEquals(42, claims.personnelId());
        assertEquals(Set.of(RetrievalScopes.ANIMALS_READ), claims.scopes());
        assertEquals("jti-123", claims.jti());
    }

    @Test
    void wrongSignatureIsRejected() {
        String token = sign(baseClaims(Instant.now(), 60), OTHER_SECRET);

        assertThrows(SecurityException.class, () -> verifier.verify(token));
    }

    @Test
    void wrongIssuerIsRejected() {
        Map<String, Object> claims = baseClaims(Instant.now(), 60);
        claims.put("iss", "someone-else");

        assertThrows(SecurityException.class, () -> verifier.verify(token(claims)));
    }

    @Test
    void wrongAudienceIsRejected() {
        Map<String, Object> claims = baseClaims(Instant.now(), 60);
        claims.put("aud", List.of("rafiq-ai-service"));

        assertThrows(SecurityException.class, () -> verifier.verify(token(claims)));
    }

    @Test
    void expiredTokenIsRejected() {
        String token = token(baseClaims(Instant.now().minusSeconds(120), 60));

        assertThrows(SecurityException.class, () -> verifier.verify(token));
    }

    @Test
    void futureIssuedAtIsRejected() {
        String token = token(baseClaims(Instant.now().plusSeconds(60), 60));

        assertThrows(SecurityException.class, () -> verifier.verify(token));
    }

    @Test
    void invalidRoleIsRejected() {
        Map<String, Object> claims = baseClaims(Instant.now(), 60);
        claims.put("role", "ADOPTANT");

        assertThrows(SecurityException.class, () -> verifier.verify(token(claims)));
    }

    @Test
    void missingRequiredClaimsAreRejected() {
        for (String claim : List.of(
                "iss", "aud", "sub", "role", "iat", "exp", "jti", "scope")) {
            Map<String, Object> claims = baseClaims(Instant.now(), 60);
            claims.remove(claim);

            assertThrows(SecurityException.class,
                    () -> verifier.verify(token(claims)),
                    "claim should be required: " + claim);
        }
    }

    @Test
    void invalidScopesAreRejected() {
        for (String scope : List.of(
                "", "   ", "Animals.Read", "shelter..read",
                "shelter.admin.read")) {
            Map<String, Object> claims = baseClaims(Instant.now(), 60);
            claims.put("scope", scope);

            assertThrows(SecurityException.class,
                    () -> verifier.verify(token(claims)),
                    "scope should be rejected: " + scope);
        }
    }

    @Test
    void wrongClaimTypesAreRejected() {
        Map<String, Object> roleList = baseClaims(Instant.now(), 60);
        roleList.put("role", List.of("PERSONNEL"));
        Map<String, Object> scopeList = baseClaims(Instant.now(), 60);
        scopeList.put("scope", List.of(RetrievalScopes.ANIMALS_READ));
        String malformedIssuedAt = signedRaw(
                "{\"iss\":\"rafiq-java\","
                        + "\"aud\":[\"rafiq-java-retrieval\"],"
                        + "\"sub\":\"42\",\"role\":\"PERSONNEL\","
                        + "\"scope\":\"shelter.animals.read\","
                        + "\"iat\":\"not-a-date\",\"exp\":4102444800,"
                        + "\"jti\":\"malformed-iat\"}");

        assertThrows(SecurityException.class,
                () -> verifier.verify(token(roleList)));
        assertThrows(SecurityException.class,
                () -> verifier.verify(token(scopeList)));
        assertThrows(SecurityException.class,
                () -> verifier.verify(malformedIssuedAt));
    }

    @Test
    void tooManyScopesAreRejected() {
        List<String> scopes = new ArrayList<>();
        for (int i = 0; i < RetrievalTokenVerifier.MAX_SCOPES + 1; i++) {
            scopes.add("scope" + i + ".read");
        }
        Map<String, Object> claims = baseClaims(Instant.now(), 60);
        claims.put("scope", String.join(" ", scopes));

        assertThrows(SecurityException.class, () -> verifier.verify(token(claims)));
    }

    @Test
    void excessiveLifetimeIsRejected() {
        String token = token(baseClaims(Instant.now(), 121));

        assertThrows(SecurityException.class, () -> verifier.verify(token));
    }

    @Test
    void nonNumericOrZeroSubjectIsRejected() {
        for (String subject : List.of("not-a-number", "0", "-1")) {
            Map<String, Object> claims = baseClaims(Instant.now(), 60);
            claims.put("sub", subject);

            assertThrows(SecurityException.class, () -> verifier.verify(token(claims)));
        }
    }

    @Test
    void missingOrOversizedJtiIsRejected() {
        Map<String, Object> blank = baseClaims(Instant.now(), 60);
        blank.put("jti", " ");
        Map<String, Object> oversized = baseClaims(Instant.now(), 60);
        oversized.put("jti", "x".repeat(RetrievalTokenVerifier.MAX_JTI_LENGTH + 1));

        assertThrows(SecurityException.class, () -> verifier.verify(token(blank)));
        assertThrows(SecurityException.class, () -> verifier.verify(token(oversized)));
    }

    @Test
    void algNoneAndHs512AreRejected() {
        Map<String, Object> claims = baseClaims(Instant.now(), 60);
        String none = Jwts.builder().claims(claims).compact();
        String hs512 = Jwts.builder()
                .claims(claims)
                .signWith(Keys.hmacShaKeyFor(new byte[64]), Jwts.SIG.HS512)
                .compact();

        assertThrows(SecurityException.class, () -> verifier.verify(none));
        assertThrows(SecurityException.class, () -> verifier.verify(hs512));
    }

    @Test
    void malformedOrBlankTokenIsRejected() {
        assertThrows(SecurityException.class, () -> verifier.verify(null));
        assertThrows(SecurityException.class, () -> verifier.verify(""));
        assertThrows(SecurityException.class, () -> verifier.verify("not-a-jwt"));
    }

    @Test
    void constructorRejectsInvalidConfiguration() {
        assertThrows(IllegalArgumentException.class,
                () -> new RetrievalTokenVerifier(new byte[31], 5, 120));
        assertThrows(IllegalArgumentException.class,
                () -> new RetrievalTokenVerifier(SECRET, -1, 120));
        assertThrows(IllegalArgumentException.class,
                () -> new RetrievalTokenVerifier(SECRET, 5, 0));
        assertThrows(IllegalArgumentException.class,
                () -> new RetrievalTokenVerifier(SECRET, 5, 121));
    }

    private static Map<String, Object> baseClaims(Instant issuedAt, long ttlSeconds) {
        Map<String, Object> claims = new HashMap<>();
        claims.put("iss", "rafiq-java");
        claims.put("aud", List.of("rafiq-java-retrieval"));
        claims.put("sub", "42");
        claims.put("role", "PERSONNEL");
        claims.put("scope", RetrievalScopes.ANIMALS_READ);
        claims.put("iat", Date.from(issuedAt));
        claims.put("exp", Date.from(issuedAt.plusSeconds(ttlSeconds)));
        claims.put("jti", "jti-123");
        return claims;
    }

    private static String token(Map<String, Object> claims) {
        return sign(claims, SECRET);
    }

    private static String sign(Map<String, Object> claims, byte[] secret) {
        SecretKey key = Keys.hmacShaKeyFor(secret);
        String token = Jwts.builder()
                .claims(claims)
                .signWith(key, Jwts.SIG.HS256)
                .compact();
        assertTrue(token.chars().filter(ch -> ch == '.').count() == 2);
        return token;
    }

    private static String signedRaw(String payloadJson) {
        try {
            Base64.Encoder encoder = Base64.getUrlEncoder().withoutPadding();
            String header = encoder.encodeToString(
                    "{\"alg\":\"HS256\",\"typ\":\"JWT\"}"
                            .getBytes(StandardCharsets.UTF_8));
            String payload = encoder.encodeToString(
                    payloadJson.getBytes(StandardCharsets.UTF_8));
            String signingInput = header + "." + payload;
            javax.crypto.Mac mac = javax.crypto.Mac.getInstance("HmacSHA256");
            mac.init(Keys.hmacShaKeyFor(SECRET));
            String signature = encoder.encodeToString(
                    mac.doFinal(signingInput.getBytes(StandardCharsets.UTF_8)));
            return signingInput + "." + signature;
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
