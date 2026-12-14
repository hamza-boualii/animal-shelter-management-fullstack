package tn.enicarthage.shelter.config;

import java.time.Duration;

public final class AssistantConfig {

    private static final String URL_ENV = "PYTHON_AI_URL";
    private static final String URL_PROPERTY = "rafiq.python.url";
    private static final String DEFAULT_URL = "http://localhost:8000";

    private static final String TIMEOUT_ENV = "PYTHON_AI_TIMEOUT_SECONDS";
    private static final String TIMEOUT_PROPERTY = "rafiq.python.timeout.seconds";
    private static final String DEFAULT_TIMEOUT = "180";

    private static final String CONNECT_TIMEOUT_ENV = "PYTHON_AI_CONNECT_TIMEOUT_SECONDS";
    private static final String CONNECT_TIMEOUT_PROPERTY = "rafiq.python.connect.timeout.seconds";
    private static final String DEFAULT_CONNECT_TIMEOUT = "3";

    private static final String STATUS_TIMEOUT_ENV = "PYTHON_AI_STATUS_TIMEOUT_SECONDS";
    private static final String STATUS_TIMEOUT_PROPERTY = "rafiq.python.status.timeout.seconds";
    private static final String DEFAULT_STATUS_TIMEOUT = "10";

    private static final String ASSERTION_SECRET_ENV = "RAFIQ_INTERNAL_JWT_SECRET";
    private static final String ASSERTION_SECRET_PROPERTY = "rafiq.internal.jwt.secret";

    private static final String ASSERTION_TTL_ENV = "RAFIQ_ASSERTION_TTL_SECONDS";
    private static final String ASSERTION_TTL_PROPERTY = "rafiq.assertion.ttl.seconds";
    private static final String DEFAULT_ASSERTION_TTL = "60";
    private static final long MAX_ASSERTION_TTL_SECONDS = 120;

    private AssistantConfig() {
    }

    public static String baseUrl() {
        String url = System.getenv(URL_ENV);
        if (url == null || url.isBlank()) {
            url = System.getProperty(URL_PROPERTY, DEFAULT_URL);
        }
        url = url.trim();
        return url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
    }

    public static Duration timeout() {
        return Duration.ofSeconds(lireSecondes(TIMEOUT_ENV, TIMEOUT_PROPERTY, DEFAULT_TIMEOUT));
    }

    public static Duration connectTimeout() {
        return Duration.ofSeconds(lireSecondes(CONNECT_TIMEOUT_ENV, CONNECT_TIMEOUT_PROPERTY,
                DEFAULT_CONNECT_TIMEOUT));
    }

    public static Duration statusTimeout() {
        return Duration.ofSeconds(lireSecondes(STATUS_TIMEOUT_ENV, STATUS_TIMEOUT_PROPERTY,
                DEFAULT_STATUS_TIMEOUT));
    }

    /**
     * Returns the shared Java/Python assertion secret as configured.
     * The value is never logged or returned to a client.
     */
    public static String assertionSecret() {
        String value = System.getenv(ASSERTION_SECRET_ENV);
        if (value == null || value.isBlank()) {
            value = System.getProperty(ASSERTION_SECRET_PROPERTY);
        }
        if (value == null || value.isBlank()) {
            throw new IllegalStateException("Configuration du service IA invalide.");
        }
        return value.trim();
    }

    public static long assertionTtlSeconds() {
        long ttl = lireSecondes(ASSERTION_TTL_ENV, ASSERTION_TTL_PROPERTY, DEFAULT_ASSERTION_TTL);
        return Math.min(ttl, MAX_ASSERTION_TTL_SECONDS);
    }

    private static long lireSecondes(String env, String property, String defaut) {
        String valeur = System.getenv(env);
        if (valeur == null || valeur.isBlank()) {
            valeur = System.getProperty(property, defaut);
        }
        if (valeur == null || valeur.isBlank()) {
            valeur = defaut;
        }
        try {
            long secondes = Long.parseLong(valeur.trim());
            return secondes > 0 ? secondes : Long.parseLong(defaut);
        } catch (NumberFormatException e) {
            return Long.parseLong(defaut);
        }
    }
}
