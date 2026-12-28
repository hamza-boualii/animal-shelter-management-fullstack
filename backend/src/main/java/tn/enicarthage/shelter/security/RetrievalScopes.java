package tn.enicarthage.shelter.security;

import java.util.Set;

/**
 * Explicit read scopes carried by a retrieval token.
 *
 * <p>The existing application exposes one authenticated role, {@code PERSONNEL},
 * which may read all of these categories. Scopes keep the internal API narrow
 * and make accidental broad access visible.</p>
 */
public final class RetrievalScopes {

    public static final String ANIMALS_READ = "shelter.animals.read";
    public static final String ADOPTIONS_READ = "shelter.adoptions.read";
    public static final String MEDICAL_READ = "shelter.medical.read";
    public static final String DONATIONS_READ = "shelter.donations.read";

    /** Scopes the assistant may request when it mints a retrieval token. */
    public static final Set<String> ASSISTANT_READ = Set.of(
            ANIMALS_READ,
            ADOPTIONS_READ,
            MEDICAL_READ,
            DONATIONS_READ
    );

    /** Every scope defined by the retrieval contract. */
    public static final Set<String> KNOWN = ASSISTANT_READ;

    public static boolean isKnown(String scope) {
        return scope != null && KNOWN.contains(scope);
    }

    private RetrievalScopes() {
    }
}
