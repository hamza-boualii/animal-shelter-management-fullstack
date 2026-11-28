package tn.enicarthage.shelter.service;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

import com.google.gson.Gson;
import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;

import tn.enicarthage.shelter.dto.AssistantChatRequest;
import tn.enicarthage.shelter.dto.AssistantChatResponse;
import tn.enicarthage.shelter.dto.AssistantMessage;
import tn.enicarthage.shelter.dto.AssistantStatusResponse;

/**
 * Passerelle vers le modèle local Ollama utilisé par l'espace personnel.
 *
 * <p>Le serveur Java ne génère aucune réponse factice : si Ollama n'est pas
 * démarré, une erreur explicite est renvoyée à l'interface.</p>
 */
public class AssistantService {

    private static final String DEFAULT_OLLAMA_URL = "http://localhost:11434";
    private static final String DEFAULT_MODEL = "llama3.1";
    private static final String SYSTEM_PROMPT =
            "Tu es Rafiq, l'assistant bienveillant de l'espace personnel du sanctuaire animalier Rafiq en Tunisie. "
            + "Tu aides l'équipe du refuge à comprendre les animaux, les demandes d'adoption, les dossiers médicaux "
            + "et les dons. Réponds toujours en français, de façon chaleureuse, concise et structurée. "
            + "Tu es un assistant de lecture et de rédaction : ne prétends jamais avoir modifié une donnée. "
            + "Si une information n'est pas présente dans le contexte fourni par l'application, dis-le clairement "
            + "au lieu de l'inventer.";

    private final Gson gson = new Gson();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(3))
            .build();

    public AssistantChatResponse discuter(AssistantChatRequest request) {
        if (request == null || request.getMessages() == null || request.getMessages().isEmpty()) {
            throw new IllegalArgumentException("Le message est obligatoire.");
        }

        List<AssistantMessage> messages = new ArrayList<>();
        messages.add(new AssistantMessage("system", promptSysteme(request.getContexte())));
        for (AssistantMessage message : request.getMessages()) {
            if (message == null || message.getContent() == null || message.getContent().isBlank()) {
                continue;
            }
            String role = "assistant".equalsIgnoreCase(message.getRole()) ? "assistant" : "user";
            messages.add(new AssistantMessage(role, message.getContent()));
        }

        String modele = modele(request.getModel());

        JsonObject payload = new JsonObject();
        payload.addProperty("model", modele);
        payload.addProperty("stream", false);
        JsonArray messagesJson = new JsonArray();
        for (AssistantMessage message : messages) {
            JsonObject item = new JsonObject();
            item.addProperty("role", message.getRole());
            item.addProperty("content", message.getContent());
            messagesJson.add(item);
        }
        payload.add("messages", messagesJson);

        HttpRequest httpRequest = HttpRequest.newBuilder()
                .uri(URI.create(urlOllama() + "/api/chat"))
                .timeout(Duration.ofSeconds(180))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(gson.toJson(payload)))
                .build();

        try {
            HttpResponse<String> response = httpClient.send(httpRequest,
                    HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200) {
                throw new IllegalStateException(
                        "Le modèle Ollama a répondu avec le statut " + response.statusCode() + ".");
            }

            JsonObject corps = JsonParser.parseString(response.body()).getAsJsonObject();
            JsonObject message = corps.has("message") && corps.get("message").isJsonObject()
                    ? corps.getAsJsonObject("message")
                    : null;
            String contenu = message != null && message.has("content")
                    ? message.get("content").getAsString()
                    : null;

            if (contenu == null || contenu.isBlank()) {
                throw new IllegalStateException("Le modèle Ollama a renvoyé une réponse vide.");
            }

            return new AssistantChatResponse(contenu.trim(), modele);
        } catch (IOException e) {
            throw new IllegalStateException(
                    "Le service Ollama local est indisponible. Démarrez Ollama puis réessayez.", e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("La requête vers Ollama a été interrompue.", e);
        }
    }

    public AssistantStatusResponse statut() {
        String modele = modele(null);
        HttpRequest httpRequest = HttpRequest.newBuilder()
                .uri(URI.create(urlOllama() + "/api/tags"))
                .timeout(Duration.ofSeconds(4))
                .GET()
                .build();

        try {
            HttpResponse<String> response = httpClient.send(httpRequest,
                    HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() == 200) {
                return new AssistantStatusResponse(true, modele,
                        "Prêt • Modèle local connecté (" + modele + ")");
            }
            return new AssistantStatusResponse(false, modele,
                    "Ollama répond avec le statut " + response.statusCode() + ".");
        } catch (IOException e) {
            return new AssistantStatusResponse(false, modele,
                    "Service Ollama local injoignable sur " + urlOllama() + ".");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return new AssistantStatusResponse(false, modele,
                    "La vérification du service Ollama a été interrompue.");
        }
    }

    private String promptSysteme(String contexte) {
        if (contexte == null || contexte.isBlank()) {
            return SYSTEM_PROMPT;
        }
        return SYSTEM_PROMPT + "\n\nContexte réel du refuge fourni par l'application :\n" + contexte;
    }

    private String urlOllama() {
        String url = System.getenv("OLLAMA_URL");
        if (url == null || url.isBlank()) {
            url = System.getProperty("rafiq.ollama.url", DEFAULT_OLLAMA_URL);
        }
        return url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
    }

    private String modele(String demande) {
        if (demande != null && !demande.isBlank()) {
            return demande.trim();
        }
        String modele = System.getenv("OLLAMA_MODEL");
        if (modele == null || modele.isBlank()) {
            modele = System.getProperty("rafiq.ollama.model", DEFAULT_MODEL);
        }
        return modele;
    }
}
