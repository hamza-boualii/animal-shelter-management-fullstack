package tn.enicarthage.shelter.config;

public final class CorsConfig {

    private static final String ORIGIN_ENV = "SHELTER_FRONTEND_ORIGIN";
    private static final String ORIGIN_PROPERTY = "shelter.cors.origin";
    private static final String DEFAULT_ORIGIN = "http://localhost:5173";
    private static final String ALLOWED_HEADERS = "Content-Type, Authorization";
    private static final String ALLOWED_METHODS = "GET, POST, PUT, DELETE, OPTIONS";

    private CorsConfig() {
    }

    public static String origin() {
        String value = System.getenv(ORIGIN_ENV);
        if (value == null || value.isBlank()) {
            value = System.getProperty(ORIGIN_PROPERTY);
        }
        return value == null || value.isBlank() ? DEFAULT_ORIGIN : value.trim();
    }

    public static String allowedHeaders() {
        return ALLOWED_HEADERS;
    }

    public static String allowedMethods() {
        return ALLOWED_METHODS;
    }
}
