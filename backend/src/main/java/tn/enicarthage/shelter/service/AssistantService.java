package tn.enicarthage.shelter.service;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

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

public class AssistantService {

    private static final String SYSTEM_PROMPT =
            "Tu es Rafiq, l'assistant bienveillant de l'espace personnel du sanctuaire animalier Rafiq en Tunisie. "
            + "Tu aides l'équipe du refuge à comprendre les animaux, les demandes d'adoption, les dossiers médicaux "
            + "et les dons. Réponds toujours en français, de façon chaleureuse, concise et structurée. "
            + "Tu es un assistant de lecture et de rédaction : ne prétends jamais avoir modifié une donnée. "
            + "Si une information n'est pas présente dans le contexte fourni par l'application, dis-le clairement "
            + "au lieu de l'inventer.";

    private final Gson gson = new Gson();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(AssistantConfig.connectTimeout())
            .build();

    public AssistantChatResponse discuter(AssistantChatRequest request) {
        if (request == null || request.getMessages() == null || request.getMessages().isEmpty()) {
            throw new IllegalArgumentException("Le message est obligatoire.");
        }

        List<AssistantMessage> messages = new ArrayList<>();
        for (AssistantMessage message : request.getMessages()) {
            if (message == null || message.getContent() == null || message.getContent().isBlank()) {
                continue;
            }
            String role = "assistant".equalsIgnoreCase(message.getRole()) ? "assistant" : "user";
            messages.add(new AssistantMessage(role, message.getContent()));
        }
        if (messages.isEmpty()) {
            throw new IllegalArgumentException("Le message est obligatoire.");
        }

        int dernierMessageUtilisateur = -1;
        for (int i = messages.size() - 1; i >= 0; i--) {
            if ("user".equals(messages.get(i).getRole())) {
                dernierMessageUtilisateur = i;
                break;
            }
        }
        if (dernierMessageUtilisateur < 0) {
            throw new IllegalArgumentException("Le message est obligatoire.");
        }

        JsonObject payload = new JsonObject();
        payload.addProperty("message", messages.get(dernierMessageUtilisateur).getContent());

        JsonArray historique = new JsonArray();
        ajouterMessage(historique, new AssistantMessage("system", promptSysteme(request.getContexte())));
        for (int i = 0; i < dernierMessageUtilisateur; i++) {
            ajouterMessage(historique, messages.get(i));
        }
        payload.add("history", historique);

        String modeleDemande = request.getModel();
        if (modeleDemande != null && !modeleDemande.isBlank()) {
            payload.addProperty("model", modeleDemande.trim());
        }

        URI uri = uriService("/chat");
        HttpRequest httpRequest = HttpRequest.newBuilder()
                .uri(uri)
                .timeout(AssistantConfig.timeout())
                .header("Content-Type", "application/json")
                .header("Accept", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(gson.toJson(payload)))
                .build();

        try {
            HttpResponse<String> response = httpClient.send(httpRequest,
                    HttpResponse.BodyHandlers.ofString());
            String corps = response.body();
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new IllegalStateException(messageErreurHttp(response.statusCode(), corps));
            }

            JsonObject donnees = parserObjet(corps);
            String contenu = lireTexte(donnees, "response");
            String modele = lireTexte(donnees, "model");
            if (contenu == null || contenu.isBlank() || modele == null || modele.isBlank()) {
                throw new IllegalStateException("Réponse du service IA invalide.");
            }

            return new AssistantChatResponse(contenu.trim(), modele.trim());
        } catch (HttpTimeoutException e) {
            throw new IllegalStateException("Le service IA a dépassé le délai d'attente.", e);
        } catch (IOException e) {
            throw new IllegalStateException("Le service IA est indisponible sur " + AssistantConfig.baseUrl() + ".", e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("La requête vers le service IA a été interrompue.", e);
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
                    HttpResponse.BodyHandlers.ofString());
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
                    "Service IA injoignable sur " + AssistantConfig.baseUrl() + ".");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return new AssistantStatusResponse(false, "",
                    "La vérification du service IA a été interrompue.");
        } catch (RuntimeException e) {
            return new AssistantStatusResponse(false, "", "Réponse du service IA invalide.");
        }
    }

    private URI uriService(String chemin) {
        String base = AssistantConfig.baseUrl();
        URI uri;
        try {
            uri = URI.create(base + chemin);
        } catch (RuntimeException e) {
            throw new IllegalStateException("Configuration du service IA invalide.", e);
        }
        if (!uri.isAbsolute()) {
            throw new IllegalStateException("Configuration du service IA invalide.");
        }
        return uri;
    }

    private void ajouterMessage(JsonArray historique, AssistantMessage message) {
        JsonObject item = new JsonObject();
        item.addProperty("role", message.getRole());
        item.addProperty("content", message.getContent());
        historique.add(item);
    }

    private JsonObject parserObjet(String corps) {
        JsonObject donnees = parserObjetSouple(corps);
        if (donnees == null) {
            throw new IllegalStateException("Réponse du service IA invalide.");
        }
        return donnees;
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

    private String messageErreurHttp(int statut, String corps) {
        String base = "Le service IA a répondu avec le statut " + statut + ".";
        String detail = lireDetail(corps);
        return detail == null || detail.isBlank() ? base : base + " " + detail;
    }

    private String promptSysteme(String contexte) {
        if (contexte == null || contexte.isBlank()) {
            return SYSTEM_PROMPT;
        }
        return SYSTEM_PROMPT + "\n\nContexte réel du refuge fourni par l'application :\n" + contexte;
    }
}
