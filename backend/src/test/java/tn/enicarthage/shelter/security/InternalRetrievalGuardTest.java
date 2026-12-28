package tn.enicarthage.shelter.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;

import org.junit.jupiter.api.Test;

import tn.enicarthage.shelter.exception.ForbiddenException;

public class InternalRetrievalGuardTest {

    private static final byte[] SECRET = "0123456789abcdef0123456789abcdef"
            .getBytes(StandardCharsets.UTF_8);

    private final RetrievalTokenService tokenService =
            new RetrievalTokenService(SECRET, 60);
    private final RetrievalTokenVerifier verifier =
            new RetrievalTokenVerifier(SECRET, 5, 120);

    @Test
    void validTokenWithTheRequiredScopeIsAccepted() {
        InternalRetrievalGuard guard = new InternalRetrievalGuard(
                verifier, personnelId -> personnelId == 42);
        String token = tokenService.mint(42, RetrievalScopes.ASSISTANT_READ);

        InternalRetrievalGuard.Principal principal =
                guard.authorize(token, RetrievalScopes.ANIMALS_READ);

        assertEquals(42, principal.personnelId());
        assertTrue(principal.scopes().contains(RetrievalScopes.ANIMALS_READ));
    }

    @Test
    void insufficientScopeIsForbidden() {
        InternalRetrievalGuard guard = new InternalRetrievalGuard(
                verifier, personnelId -> true);
        String token = tokenService.mint(42, List.of(RetrievalScopes.ANIMALS_READ));

        assertThrows(ForbiddenException.class,
                () -> guard.authorize(token, RetrievalScopes.DONATIONS_READ));
    }

    @Test
    void unknownScopeIsForbidden() {
        InternalRetrievalGuard guard = new InternalRetrievalGuard(
                verifier, personnelId -> true);
        String token = tokenService.mint(42, RetrievalScopes.ASSISTANT_READ);

        assertThrows(ForbiddenException.class,
                () -> guard.authorize(token, "shelter.admin.read"));
    }

    @Test
    void missingOrMalformedHeaderIsRejected() {
        InternalRetrievalGuard guard = new InternalRetrievalGuard(
                verifier, personnelId -> true);

        for (String header : new String[]{null, "", "   ", "not-a-jwt", "a.b"}) {
            assertThrows(SecurityException.class,
                    () -> guard.authorize(header, RetrievalScopes.ANIMALS_READ));
        }
    }

    @Test
    void personnelThatNoLongerExistsIsRejected() {
        InternalRetrievalGuard guard = new InternalRetrievalGuard(
                verifier, personnelId -> false);
        String token = tokenService.mint(42, RetrievalScopes.ASSISTANT_READ);

        assertThrows(SecurityException.class,
                () -> guard.authorize(token, RetrievalScopes.ANIMALS_READ));
    }

    @Test
    void expiredTokenIsRejected() {
        String token = tokenService.mint(
                42, RetrievalScopes.ASSISTANT_READ,
                Instant.now().minusSeconds(120));
        InternalRetrievalGuard guard = new InternalRetrievalGuard(
                verifier, personnelId -> true);

        assertThrows(SecurityException.class,
                () -> guard.authorize(token, RetrievalScopes.ANIMALS_READ));
    }

    @Test
    void constructorRejectsMissingDependencies() {
        assertThrows(IllegalArgumentException.class,
                () -> new InternalRetrievalGuard(null, personnelId -> true));
        assertThrows(IllegalArgumentException.class,
                () -> new InternalRetrievalGuard(verifier, null));
    }
}
