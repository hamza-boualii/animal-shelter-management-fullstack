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
