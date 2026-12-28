package tn.enicarthage.shelter.security;

import java.util.Set;
import java.util.function.IntPredicate;
import java.util.regex.Pattern;

import tn.enicarthage.shelter.config.RetrievalConfig;
import tn.enicarthage.shelter.dao.PersonnelDAO;
import tn.enicarthage.shelter.exception.ForbiddenException;

/**
 * Authenticates and authorizes every internal retrieval request.
 *
 * <p>The caller must present a valid retrieval token in
 * {@value #HEADER}. The personnel identity comes from the token subject and is
 * checked against the personnel table. The requested operation must be covered
 * by the token's explicit scope.</p>
 */
public final class InternalRetrievalGuard {

    public static final String HEADER = "X-Rafiq-Retrieval-Token";
    public static final int MAX_TOKEN_CHARS = 4096;

    private static final long CLOCK_LEEWAY_SECONDS = 5;
    private static final Pattern TOKEN_PATTERN = Pattern.compile(
            "[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+");

    private final RetrievalTokenVerifier verifier;
    private final IntPredicate personnelExists;

    public InternalRetrievalGuard(RetrievalTokenVerifier verifier,
            IntPredicate personnelExists) {
        if (verifier == null || personnelExists == null) {
            throw new IllegalArgumentException("Le garde de recuperation est invalide.");
        }
        this.verifier = verifier;
        this.personnelExists = personnelExists;
    }

    public static InternalRetrievalGuard fromEnvironment() {
        byte[] secret = RetrievalTokenService.decodeSecret(
                RetrievalConfig.retrievalSecret());
        PersonnelDAO personnelDAO = new PersonnelDAO();
        RetrievalTokenVerifier verifier = new RetrievalTokenVerifier(
                secret, CLOCK_LEEWAY_SECONDS, RetrievalTokenService.MAX_TTL_SECONDS);
        return new InternalRetrievalGuard(verifier,
                personnelId -> personnelDAO.findById(personnelId) != null);
    }

    public Principal authorize(String headerValue, String requiredScope) {
        RetrievalClaims claims = verifier.verify(extract(headerValue));

        if (!personnelExists.test(claims.personnelId())) {
            throw new SecurityException("Authentification requise.");
        }
        if (requiredScope == null || !claims.scopes().contains(requiredScope)) {
            throw new ForbiddenException("Acces refuse.");
        }
        return new Principal(claims.personnelId(), claims.scopes(), claims.jti());
    }

    private static String extract(String headerValue) {
        String token = headerValue == null ? "" : headerValue.trim();
        if (token.isEmpty()
                || token.length() > MAX_TOKEN_CHARS
                || !TOKEN_PATTERN.matcher(token).matches()) {
            throw new SecurityException("Authentification requise.");
        }
        return token;
    }

    public record Principal(int personnelId, Set<String> scopes, String jti) {
    }
}
