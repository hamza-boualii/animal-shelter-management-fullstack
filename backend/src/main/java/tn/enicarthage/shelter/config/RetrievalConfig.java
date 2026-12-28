package tn.enicarthage.shelter.config;

/**
 * Configuration for the Python -> Java retrieval credential.
 *
 * <p>This secret is deliberately separate from {@code RAFIQ_INTERNAL_JWT_SECRET}.
 * The Java-to-Python assertion and the retrieval token have different audiences
 * and must not share a signing key.</p>
 */
public final class RetrievalConfig {

    private static final String SECRET_ENV = "RAFIQ_RETRIEVAL_JWT_SECRET";
    private static final String SECRET_PROPERTY = "rafiq.retrieval.jwt.secret";

    private static final String TTL_ENV = "RAFIQ_RETRIEVAL_TTL_SECONDS";
    private static final String TTL_PROPERTY = "rafiq.retrieval.ttl.seconds";
    private static final String DEFAULT_TTL = "120";
    private static final long MAX_TTL_SECONDS = 120;

    private RetrievalConfig() {
    }

    /**
     * Returns the dedicated retrieval signing secret as configured.
     * The value is never logged or returned to a client.
     */
    public static String retrievalSecret() {
        String value = System.getenv(SECRET_ENV);
        if (value == null || value.isBlank()) {
            value = System.getProperty(SECRET_PROPERTY);
        }
        if (value == null || value.isBlank()) {
            throw new IllegalStateException(
                    "Configuration du service de recuperation invalide.");
        }
        return value.trim();
    }

    public static long retrievalTtlSeconds() {
        String value = System.getenv(TTL_ENV);
        if (value == null || value.isBlank()) {
            value = System.getProperty(TTL_PROPERTY, DEFAULT_TTL);
        }
        long ttl;
        try {
            ttl = Long.parseLong(value.trim());
        } catch (NumberFormatException e) {
            ttl = Long.parseLong(DEFAULT_TTL);
        }
        if (ttl <= 0) {
            ttl = Long.parseLong(DEFAULT_TTL);
        }
        return Math.min(ttl, MAX_TTL_SECONDS);
    }
}
