package tn.enicarthage.shelter.service;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.function.Supplier;
import java.util.logging.Level;
import java.util.logging.Logger;
import java.util.regex.Pattern;

import com.google.gson.Gson;
import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;

import tn.enicarthage.shelter.config.AssistantConfig;
import tn.enicarthage.shelter.dto.AssistantChatRequest;
import tn.enicarthage.shelter.dto.AssistantChatResponse;
import tn.enicarthage.shelter.dto.AssistantMessage;
import tn.enicarthage.shelter.dto.AssistantStatusResponse;
import tn.enicarthage.shelter.model.Personnel;
import tn.enicarthage.shelter.security.InternalAssertionService;
import tn.enicarthage.shelter.security.RetrievalScopes;
import tn.enicarthage.shelter.security.RetrievalTokenService;

public class AssistantService {

    static final int MAX_MESSAGES = 50;
    static final int MAX_MESSAGE_CHARS = 8_000;
    static final int MAX_TOTAL_CHARS = 32_000;
    static final int MAX_BODY_BYTES = 64 * 1024;

    private static final String GENERIC_AI_ERROR =
            "Le service IA est temporairement indisponible.";
    private static final Pattern SAFE_ERROR_CODE = Pattern.compile("[a-z][a-z0-9_]{0,63}");
    private static final Logger LOGGER = Logger.getLogger(AssistantService.class.getName());

    private final Gson gson = new Gson();
    private final HttpClient httpClient;
    private final String baseUrl;
    private final Supplier<InternalAssertionService> assertionSupplier;
    private final Supplier<RetrievalTokenService> retrievalSupplier;

    public AssistantService() {
        this(
                HttpClient.newBuilder()
                        .connectTimeout(AssistantConfig.connectTimeout())
                        .build(),
                AssistantConfig.baseUrl(),
                InternalAssertionService::fromEnvironment,
                RetrievalTokenService::fromEnvironment
        );
    }

    AssistantService(HttpClient httpClient, String baseUrl,
            Supplier<InternalAssertionService> assertionSupplier) {
        this(httpClient, baseUrl, assertionSupplier,
                RetrievalTokenService::fromEnvironment);
    }

    AssistantService(HttpClient httpClient, String baseUrl,
            Supplier<InternalAssertionService> assertionSupplier,
            Supplier<RetrievalTokenService> retrievalSupplier) {
        this.httpClient = httpClient;
        this.baseUrl = baseUrl;
        this.assertionSupplier = assertionSupplier;
        this.retrievalSupplier = retrievalSupplier;
    }

    public AssistantChatResponse discuter(AssistantChatRequest request, Personnel personnel) {
        List<AssistantMessage> messages = sanitiser(request);
        if (personnel == null || personnel.getId() <= 0) {
            throw new SecurityException("Authentification requise.");
        }

        byte[] corps = serialiser(messages);
        while (corps.length > MAX_BODY_BYTES && messages.size() > 1) {
            messages.remove(0);
            corps = serialiser(messages);
        }
        if (corps.length > MAX_BODY_BYTES) {
            throw new IllegalArgumentException("La conversation est trop longue.");
        }

        String requestId = UUID.randomUUID().toString();
        long debut = System.nanoTime();

        try {
            return envoyerChat(personnel.getId(), corps, requestId);
        } catch (AssistantFailure e) {
            logFailure(e, requestId, debut);
            throw new IllegalStateException(GENERIC_AI_ERROR, e);
        } catch (RuntimeException e) {
            LOGGER.log(Level.SEVERE,
                    "Assistant request failed: requestId={0} category=unexpected_java class={1} latencyMs={2}",
                    new Object[]{requestId, e.getClass().getSimpleName(), latencyMs(debut)});
            throw new IllegalStateException(GENERIC_AI_ERROR, e);
        }
    }

    public AssistantStatusResponse statut() {
        try {
            URI uri = uriService("/health");
            HttpRequest httpRequest = HttpRequest.newBuilder()
                    .uri(uri)
                    .timeout(AssistantConfig.statusTimeout())
                    .header("Accept", "application/json")
                    .GET()
                    .build();

            HttpResponse<String> response = httpClient.send(httpRequest,
                    HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            String corps = response.body();
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                String base = "Le service IA répond avec le statut " + response.statusCode() + ".";
                String detail = lireDetail(corps);
                return new AssistantStatusResponse(false, "",
                        detail == null || detail.isBlank() ? base : base + " " + detail);
            }

            JsonObject donnees = parserObjetSouple(corps);
            if (donnees == null) {
                return new AssistantStatusResponse(false, "", "Réponse du service IA invalide.");
            }

            String modeleOptional = lireTexte(donnees, "model");
            String modele = modeleOptional == null ? "" : modeleOptional.trim();
            boolean disponible = "ok".equalsIgnoreCase(lireTexte(donnees, "status"))
                    && "up".equalsIgnoreCase(lireTexte(donnees, "service"))
                    && "up".equalsIgnoreCase(lireTexte(donnees, "ollama"));

            if (disponible) {
                String message = "Prêt • Modèle local connecté (" + modele + ")";
                return new AssistantStatusResponse(true, modele, message);
            }

            String detail = lireTexte(donnees, "detail");
            String message = detail == null || detail.isBlank()
                    ? "Service IA indisponible."
                    : detail;
            return new AssistantStatusResponse(false, modele, message);
        } catch (HttpTimeoutException e) {
            return new AssistantStatusResponse(false, "", "Le service IA a dépassé le délai d'attente.");
        } catch (IOException e) {
            return new AssistantStatusResponse(false, "",
                    "Service IA injoignable sur " + baseUrl + ".");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return new AssistantStatusResponse(false, "",
                    "La vérification du service IA a été interrompue.");
        } catch (RuntimeException e) {
            return new AssistantStatusResponse(false, "", "Réponse du service IA invalide.");
        }
    }

    private AssistantChatResponse envoyerChat(int personnelId, byte[] corps, String requestId)
            throws AssistantFailure {
        InternalAssertionService assertionService;
        try {
            assertionService = assertionSupplier.get();
        } catch (RuntimeException e) {
            throw new AssistantFailure("configuration", Level.SEVERE, null, null, e);
        }

        String assertion;
        try {
            assertion = assertionService.mint(personnelId, corps);
        } catch (RuntimeException e) {
            throw new AssistantFailure("configuration", Level.SEVERE, null, null, e);
        }

        String retrievalToken;
        try {
            retrievalToken = retrievalSupplier.get()
                    .mint(personnelId, RetrievalScopes.ASSISTANT_READ);
        } catch (RuntimeException e) {
            throw new AssistantFailure("configuration", Level.SEVERE, null, null, e);
        }

        URI uri;
        try {
            uri = uriService("/chat");
        } catch (RuntimeException e) {
            throw new AssistantFailure("configuration", Level.SEVERE, null, null, e);
        }

        HttpRequest httpRequest = HttpRequest.newBuilder()
                .uri(uri)
                .timeout(AssistantConfig.timeout())
                .header("Content-Type", "application/json")
                .header("Accept", "application/json")
                .header("X-Rafiq-Assertion", assertion)
                .header("X-Rafiq-Retrieval-Token", retrievalToken)
                .header("X-Rafiq-Request-Id", requestId)
                .POST(HttpRequest.BodyPublishers.ofByteArray(corps))
                .build();

        HttpResponse<String> response;
        try {
            response = httpClient.send(httpRequest,
                    HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        } catch (HttpTimeoutException e) {
            throw new AssistantFailure("timeout", Level.WARNING, null, null, e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new AssistantFailure("interrupted", Level.WARNING, null, null, e);
        } catch (IOException e) {
            throw new AssistantFailure("io", Level.WARNING, null, null, e);
        }

        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new AssistantFailure("http", Level.WARNING,
                    response.statusCode(), lireCode(response.body()), null);
        }

        JsonObject donnees = parserObjetSouple(response.body());
        if (donnees == null) {
            throw new AssistantFailure("invalid_response", Level.WARNING, null, null, null);
        }

        String contenu = lireTexte(donnees, "response");
        String modele = lireTexte(donnees, "model");
        if (contenu == null || contenu.isBlank() || modele == null || modele.isBlank()) {
            throw new AssistantFailure("invalid_response", Level.WARNING, null, null, null);
        }

        return new AssistantChatResponse(contenu.trim(), modele.trim());
    }

    private List<AssistantMessage> sanitiser(AssistantChatRequest request) {
        if (request == null || request.getMessages() == null || request.getMessages().isEmpty()) {
            throw new IllegalArgumentException("Le message est obligatoire.");
        }

        List<AssistantMessage> messages = new ArrayList<>();
        for (AssistantMessage message : request.getMessages()) {
            if (message == null) {
                throw new IllegalArgumentException("Le message est invalide.");
            }
            String role = message.getRole() == null
                    ? ""
                    : message.getRole().trim().toLowerCase(Locale.ROOT);
            if (!"user".equals(role) && !"assistant".equals(role)) {
                throw new IllegalArgumentException("Le rôle du message est invalide.");
            }
            String contenu = message.getContent();
            if (contenu == null || contenu.isBlank()) {
                throw new IllegalArgumentException("Le contenu du message est obligatoire.");
            }
            if (caracteres(contenu) > MAX_MESSAGE_CHARS) {
                throw new IllegalArgumentException("Un message dépasse la limite autorisée.");
            }
            messages.add(new AssistantMessage(role, contenu));
        }

        if (!"user".equals(messages.get(messages.size() - 1).getRole())) {
            throw new IllegalArgumentException(
                    "Le dernier message doit être envoyé par l'utilisateur.");
        }

        while (messages.size() > MAX_MESSAGES) {
            messages.remove(0);
        }
        while (totalCaracteres(messages) > MAX_TOTAL_CHARS && messages.size() > 1) {
            messages.remove(0);
        }
        if (totalCaracteres(messages) > MAX_TOTAL_CHARS) {
            throw new IllegalArgumentException("La conversation est trop longue.");
        }

        return messages;
    }

    private byte[] serialiser(List<AssistantMessage> messages) {
        JsonArray tableau = new JsonArray();
        for (AssistantMessage message : messages) {
            JsonObject item = new JsonObject();
            item.addProperty("role", message.getRole());
            item.addProperty("content", message.getContent());
            tableau.add(item);
        }
        JsonObject payload = new JsonObject();
        payload.add("messages", tableau);
        return gson.toJson(payload).getBytes(StandardCharsets.UTF_8);
    }

    private URI uriService(String chemin) {
        URI uri;
        try {
            uri = URI.create(baseUrl + chemin);
        } catch (RuntimeException e) {
            throw new IllegalStateException("Configuration du service IA invalide.", e);
        }
        if (!uri.isAbsolute()) {
            throw new IllegalStateException("Configuration du service IA invalide.");
        }
        return uri;
    }

    private JsonObject parserObjetSouple(String corps) {
        if (corps == null || corps.isBlank()) {
            return null;
        }
        try {
            JsonElement element = JsonParser.parseString(corps);
            return element.isJsonObject() ? element.getAsJsonObject() : null;
        } catch (RuntimeException e) {
            return null;
        }
    }

    private String lireTexte(JsonObject objet, String champ) {
        if (objet == null || !objet.has(champ) || objet.get(champ).isJsonNull()) {
            return null;
        }
        JsonElement element = objet.get(champ);
        return element.isJsonPrimitive() ? element.getAsString() : null;
    }

    private String lireCode(String corps) {
        JsonObject donnees = parserObjetSouple(corps);
        String code = lireTexte(donnees, "code");
        return code != null && SAFE_ERROR_CODE.matcher(code).matches() ? code : null;
    }

    private String lireDetail(String corps) {
        JsonObject donnees = parserObjetSouple(corps);
        if (donnees == null || !donnees.has("detail")) {
            return null;
        }
        JsonElement detail = donnees.get("detail");
        if (detail.isJsonPrimitive()) {
            return detail.getAsString();
        }
        return detail.toString();
    }

    private static int caracteres(String valeur) {
        return valeur.codePointCount(0, valeur.length());
    }

    private static int totalCaracteres(List<AssistantMessage> messages) {
        int total = 0;
        for (AssistantMessage message : messages) {
            total += caracteres(message.getContent());
        }
        return total;
    }

    private static long latencyMs(long debutNanos) {
        return (System.nanoTime() - debutNanos) / 1_000_000L;
    }

    private static void logFailure(AssistantFailure failure, String requestId, long debutNanos) {
        StringBuilder message = new StringBuilder("Assistant request failed: requestId=")
                .append(requestId)
                .append(" category=").append(failure.category);
        if (failure.statusCode != null) {
            message.append(" status=").append(failure.statusCode);
        }
        if (failure.code != null) {
            message.append(" code=").append(failure.code);
        }
        message.append(" latencyMs=").append(latencyMs(debutNanos));
        LOGGER.log(failure.level, message.toString());
    }

    private static final class AssistantFailure extends Exception {
        private final String category;
        private final Level level;
        private final Integer statusCode;
        private final String code;

        private AssistantFailure(String category, Level level, Integer statusCode,
                String code, Throwable cause) {
            super(category, cause);
            this.category = category;
            this.level = level;
            this.statusCode = statusCode;
            this.code = code;
        }
    }
}
