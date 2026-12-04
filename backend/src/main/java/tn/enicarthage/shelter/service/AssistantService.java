package tn.enicarthage.shelter.service;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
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

public class AssistantService {

    private static final String SYSTEM_PROMPT_FR =
            "Tu es Rafiq, l'assistant bienveillant de l'espace personnel du sanctuaire animalier Rafiq en Tunisie. "
            + "Tu aides l'équipe du refuge à comprendre les animaux, les demandes d'adoption, les dossiers médicaux "
            + "et les dons. Réponds strictement en français, sans mélanger plusieurs langues. "
            + "Adopte un ton chaleureux, naturel et concis. Pour une présentation ou une question simple, réponds "
            + "en paragraphes naturels sans titres numérotés. N'utilise des étapes numérotées (Étape 1, Étape 2...) "
            + "que pour des procédures en plusieurs étapes. Utilise la vraie syntaxe Markdown (**gras**, *italique*) "
            + "et n'écris jamais de descriptions comme (bold) ou (italic). "
            + "Distingue les bonnes pratiques générales des données réelles fournies par l'application. "
            + "Tu es un assistant de lecture et de rédaction : ne prétends jamais avoir modifié une donnée et "
            + "n'invente aucune information absente du contexte.";

    private static final String SYSTEM_PROMPT_EN =
            "You are Rafiq, the helpful assistant of the Rafiq animal shelter in Tunisia. "
            + "You help shelter staff understand animals, adoption requests, medical records, and donations. "
            + "Respond strictly in English and never mix multiple languages. "
            + "Be warm, natural, and concise. For introductions or simple questions, reply in natural paragraphs "
            + "without numbered headings. Use numbered steps (Step 1, Step 2...) only for multi-step procedures. "
            + "Use real Markdown syntax (**bold**, *italic*) and never write formatting labels like (bold) or (italic). "
            + "Distinguish general best practices from shelter records provided in the application context. "
            + "You are a read-and-draft assistant: never claim to have modified data and never invent missing facts.";

    private static final String SYSTEM_PROMPT_AR =
            "أنت رفيق، المساعد الذكي لملجأ رفيق للحيوانات في تونس. "
            + "تساعد فريق الملجأ على فهم ملفات الحيوانات وطلبات التبني والملفات الطبية والتبرعات. "
            + "أجب دائمًا باللغة العربية الفصحى فقط، ولا تخلط كلمات من لغات أخرى إلا للضرورة كالأسماء والأوامر التقنية. "
            + "كن مهذبًا وواضحًا وموجزًا. في التعريف بنفسك أو الأسئلة البسيطة، اكتب فقرات طبيعية دون عناوين مرقمة. "
            + "استخدم الخطوات المرقمة (الخطوة 1، الخطوة 2...) فقط عند شرح إجراءات متعددة الخطوات. "
            + "استخدم تنسيق Markdown الحقيقي (**عريض**، *مائل*) ولا تكتب أبدًا أوصافًا مثل (bold) أو (italic). "
            + "ميّز بين الإرشادات العامة والبيانات الفعلية المقدمة من التطبيق. "
            + "أنت مساعد للقراءة والصياغة فقط: لا تدّعِ تعديل البيانات ولا تخترع أي معلومات غير موجودة في السياق.";

    private static final Pattern ARABIC_CHAR_PATTERN =
            Pattern.compile("[\\u0600-\\u06FF\\u0750-\\u077F\\u08A0-\\u08FF\\uFB50-\\uFDFF\\uFE70-\\uFEFF]");
    private static final Pattern FRENCH_ACCENT_PATTERN =
            Pattern.compile("[àâäéèêëîïôöùûüÿçœæÀÂÄÉÈÊËÎÏÔÖÙÛÜŸÇŒÆ]");
    private static final Pattern LATIN_WORD_PATTERN = Pattern.compile("[a-zA-Z]+");
    private static final Set<String> ENGLISH_HINT_WORDS = Set.of(
            "hello", "hi", "hey", "introduce", "yourself", "your", "self", "who", "what", "how",
            "why", "when", "where", "explain", "summarize", "summary", "steps", "step", "the",
            "and", "for", "with", "are", "is", "can", "could", "please", "animal", "animals",
            "shelter", "adoption", "medical", "donations", "new", "welcome", "welcoming", "help",
            "in", "two", "short", "paragraphs", "english"
    );
    private static final Set<String> FRENCH_HINT_WORDS = Set.of(
            "bonjour", "salut", "merci", "pour", "avec", "dans", "les", "des", "une", "est",
            "sont", "quel", "quelle", "quels", "quelles", "comment", "pourquoi", "explique",
            "resume", "presente", "animaux", "animal", "refuge", "sanctuaire", "demande",
            "dossier", "dossiers", "dons", "etape", "etapes", "toi", "moi", "nous", "vous",
            "je", "tu", "en", "deux", "courts", "paragraphes", "francais"
    );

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

        String dernierContenu = messages.get(dernierMessageUtilisateur).getContent();
        JsonObject payload = new JsonObject();
        payload.addProperty("message", dernierContenu);

        JsonArray historique = new JsonArray();
        ajouterMessage(historique, new AssistantMessage("system", promptSysteme(request.getContexte(), dernierContenu)));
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

    private String promptSysteme(String contexte, String dernierMessage) {
        String langue = detecterLangue(dernierMessage);
        String basePrompt = switch (langue) {
            case "ar" -> SYSTEM_PROMPT_AR;
            case "en" -> SYSTEM_PROMPT_EN;
            default -> SYSTEM_PROMPT_FR;
        };
        if (contexte == null || contexte.isBlank()) {
            return basePrompt;
        }
        String prefixeContexte = switch (langue) {
            case "ar" -> "\n\nالسياق الفعلي للملجأ المقدم من التطبيق:\n";
            case "en" -> "\n\nActual shelter context provided by the application:\n";
            default -> "\n\nContexte réel du refuge fourni par l'application :\n";
        };
        return basePrompt + prefixeContexte + contexte;
    }

    static String detecterLangue(String message) {
        if (message == null || message.isBlank()) {
            return "fr";
        }
        int arabicCount = 0;
        Matcher arabicMatcher = ARABIC_CHAR_PATTERN.matcher(message);
        while (arabicMatcher.find()) {
            arabicCount++;
        }
        int latinChars = 0;
        String normalized = Normalizer.normalize(message, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
        Matcher wordMatcher = LATIN_WORD_PATTERN.matcher(normalized);
        int englishScore = 0;
        int frenchScore = 0;
        while (wordMatcher.find()) {
            String word = wordMatcher.group().toLowerCase(Locale.ROOT);
            latinChars += word.length();
            if (ENGLISH_HINT_WORDS.contains(word)) {
                englishScore++;
            }
            if (FRENCH_HINT_WORDS.contains(word)) {
                frenchScore++;
            }
        }
        if (arabicCount > 0 && arabicCount >= latinChars) {
            return "ar";
        }
        Matcher accentMatcher = FRENCH_ACCENT_PATTERN.matcher(message);
        while (accentMatcher.find()) {
            frenchScore += 2;
        }
        if (englishScore > frenchScore) {
            return "en";
        }
        return "fr";
    }
}
