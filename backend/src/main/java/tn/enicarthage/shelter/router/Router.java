package tn.enicarthage.shelter.router;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonDeserializer;
import com.google.gson.JsonParseException;
import com.google.gson.JsonPrimitive;
import com.google.gson.JsonSerializer;
import com.sun.net.httpserver.HttpExchange;

import tn.enicarthage.shelter.config.CorsConfig;
import tn.enicarthage.shelter.config.UploadConfig;
import tn.enicarthage.shelter.controller.AdoptantController;
import tn.enicarthage.shelter.controller.AnimalController;
import tn.enicarthage.shelter.controller.AssistantController;
import tn.enicarthage.shelter.controller.AuthController;
import tn.enicarthage.shelter.controller.DemandeAdoptionController;
import tn.enicarthage.shelter.controller.DonController;
import tn.enicarthage.shelter.controller.DossierMedicalController;
import tn.enicarthage.shelter.dao.DossierMedicalDAO;
import tn.enicarthage.shelter.dto.AdoptantRequest;
import tn.enicarthage.shelter.dto.AnimalRequest;
import tn.enicarthage.shelter.dto.AssistantChatRequest;
import tn.enicarthage.shelter.dto.DemandeAdoptionRequest;
import tn.enicarthage.shelter.dto.DemandeStatutRequest;
import tn.enicarthage.shelter.dto.DonRequest;
import tn.enicarthage.shelter.dto.DossierMedicalPublicResponse;
import tn.enicarthage.shelter.dto.DossierMedicalRequest;
import tn.enicarthage.shelter.dto.LoginRequest;
import tn.enicarthage.shelter.exception.ForbiddenException;
import tn.enicarthage.shelter.exception.ResourceNotFoundException;
import tn.enicarthage.shelter.model.DossierMedical;
import tn.enicarthage.shelter.model.Personnel;
import tn.enicarthage.shelter.security.InternalRetrievalGuard;
import tn.enicarthage.shelter.security.RetrievalScopes;
import tn.enicarthage.shelter.service.AssistantRetrievalService;
import tn.enicarthage.shelter.service.ImageUploadService;
import tn.enicarthage.shelter.service.PersonnelService;
import tn.enicarthage.shelter.util.MultipartUtil;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.function.Supplier;

public class Router {

    public record Reponse(int statut, String contentType, byte[] corps) {
        public Reponse(int statut, String corpsJson) {
            this(statut, "application/json; charset=utf-8",
                    corpsJson == null ? new byte[0] : corpsJson.getBytes(StandardCharsets.UTF_8));
        }
    }

    private record Erreur(String erreur) {
    }

    private final Gson gson = new GsonBuilder()
            .registerTypeAdapter(LocalDate.class,
                    (JsonSerializer<LocalDate>) (src, type, ctx) -> new JsonPrimitive(src.toString()))
            .registerTypeAdapter(LocalDate.class,
                    (JsonDeserializer<LocalDate>) (json, type, ctx) ->
                            json.isJsonNull() ? null : LocalDate.parse(json.getAsString()))
            .registerTypeAdapter(LocalDateTime.class,
                    (JsonSerializer<LocalDateTime>) (src, type, ctx) -> new JsonPrimitive(src.toString()))
            .registerTypeAdapter(LocalDateTime.class,
                    (JsonDeserializer<LocalDateTime>) (json, type, ctx) ->
                            json.isJsonNull() ? null : LocalDateTime.parse(json.getAsString()))
            .create();

    private final AnimalController animalController = new AnimalController();
    private final AssistantController assistantController = new AssistantController();
    private final AdoptantController adoptantController = new AdoptantController();
    private final AuthController authController = new AuthController();
    private final DemandeAdoptionController demandeAdoptionController = new DemandeAdoptionController();
    private final DossierMedicalController dossierMedicalController = new DossierMedicalController();
    private final DonController donController = new DonController();
    private final ImageUploadService imageUploadService = new ImageUploadService();
    private final PersonnelService personnelService = new PersonnelService();
    private final DossierMedicalDAO dossierMedicalDAO = new DossierMedicalDAO();
    private final Supplier<InternalRetrievalGuard> internalRetrievalGuardSupplier;
    private final AssistantRetrievalService assistantRetrievalService;

    public Router() {
        this(InternalRetrievalGuard::fromEnvironment,
                new AssistantRetrievalService());
    }

    Router(Supplier<InternalRetrievalGuard> internalRetrievalGuardSupplier,
            AssistantRetrievalService assistantRetrievalService) {
        this.internalRetrievalGuardSupplier = internalRetrievalGuardSupplier;
        this.assistantRetrievalService = assistantRetrievalService;
    }

    public void dispatcher(HttpExchange exchange) throws IOException {
        String methode = exchange.getRequestMethod();

        if ("OPTIONS".equalsIgnoreCase(methode)) {
            appliquerCors(exchange);
            exchange.getResponseHeaders().set("Access-Control-Allow-Methods", CorsConfig.allowedMethods());
            exchange.getResponseHeaders().set("Access-Control-Allow-Headers", CorsConfig.allowedHeaders());
            exchange.sendResponseHeaders(204, -1);
            exchange.close();
            return;
        }

        String[] segments = exchange.getRequestURI().getPath().split("/");

        try {
            Reponse reponse = router(methode, segments, exchange);
            envoyer(exchange, reponse.statut(), reponse.contentType(), reponse.corps());
        } catch (ResourceNotFoundException e) {
            envoyerJson(exchange, 404, messageErreur(e));
        } catch (ForbiddenException e) {
            envoyerJson(exchange, 403, messageErreur(e));
        } catch (SecurityException e) {
            envoyerJson(exchange, 401, messageErreur(e));
        } catch (IllegalStateException e) {
            envoyerJson(exchange, 503, messageErreur(e));
        } catch (IllegalArgumentException e) {
            envoyerJson(exchange, 400, messageErreur(e));
        } catch (Exception e) {
            envoyerJson(exchange, 500, messageErreur(e));
        }
    }

    private Reponse router(String methode, String[] segments, HttpExchange exchange)
            throws IOException {
        if (segments.length < 2 || segments[1].isBlank()) {
            throw new ResourceNotFoundException("Route vide ou inconnue.");
        }

        switch (segments[1]) {
            case "animaux":
                return routesAnimaux(methode, segments, exchange);
            case "assistant":
                return routesAssistant(methode, segments, exchange);
            case "uploads":
                return routesUploads(methode, segments, exchange);
            case "adoptants":
                return routesAdoptants(methode, segments, exchange);
            case "auth":
                return routesAuth(methode, segments, exchange);
            case "demandes":
                return routesDemandes(methode, segments, exchange);
            case "dossiers-medicaux":
                return routesDossiersMedicaux(methode, segments, exchange);
            case "dons":
                return routesDons(methode, segments, exchange);
            case "internal":
                return routesInternal(methode, segments, exchange);
            default:
                throw new ResourceNotFoundException("Route inconnue : /" + segments[1]);
        }
    }









    private Reponse routesAnimaux(String methode, String[] segments, HttpExchange exchange)
            throws IOException {
        if (segments.length == 2) {
            switch (methode) {
                case "GET":
                    return new Reponse(200, gson.toJson(animalController.lister()));
                case "POST": {
                    Personnel personnel = verifierPersonnel(exchange);
                    AnimalRequest request = lireCorps(exchange, AnimalRequest.class);
                    request.setPersonnelId(personnel.getId());
                    return new Reponse(201, gson.toJson(animalController.creer(request)));
                }
                default:
                    throw new IllegalArgumentException("Methode non supportee : " + methode + " /animaux");
            }
        }

        if (segments.length == 3) {
            if ("upload".equals(segments[2])) {
                if ("POST".equals(methode)) {
                    return gererUpload(exchange);
                }
                throw new IllegalArgumentException("Methode non supportee : " + methode + " /animaux/upload");
            }

            int id = entier(segments[2]);
            switch (methode) {
                case "GET":
                    return new Reponse(200, gson.toJson(animalController.obtenir(id)));
                case "PUT": {
                    Personnel personnel = verifierPersonnel(exchange);
                    AnimalRequest request = lireCorps(exchange, AnimalRequest.class);
                    request.setPersonnelId(personnel.getId());
                    return new Reponse(200, gson.toJson(animalController.modifier(id, request)));
                }
                case "DELETE":
                    verifierPersonnel(exchange);
                    animalController.supprimer(id);
                    return new Reponse(204, "");
                default:
                    throw new IllegalArgumentException("Methode non supportee : " + methode
                            + " /animaux/{id}");
            }
        }

        if (segments.length == 4 && "dossier-medical".equals(segments[3])) {
            int id = entier(segments[2]);
            if (!"GET".equals(methode)) {
                throw new IllegalArgumentException("Methode non supportee : " + methode
                        + " /animaux/{id}/dossier-medical");
            }
            DossierMedical dossier = dossierMedicalDAO.findByAnimalId(id);
            if (dossier == null) {
                throw new ResourceNotFoundException("Dossier medical introuvable pour l'animal : " + id);
            }
            return new Reponse(200, gson.toJson(DossierMedicalPublicResponse.from(dossier)));
        }

        throw new ResourceNotFoundException("Route inconnue : /" + String.join("/", segments));
    }




    private Reponse routesAdoptants(String methode, String[] segments, HttpExchange exchange)
            throws IOException {
        if (segments.length == 2) {
            switch (methode) {
                case "POST": {
                    AdoptantRequest request = lireCorps(exchange, AdoptantRequest.class);
                    return new Reponse(201, gson.toJson(adoptantController.creer(request)));
                }
                default:
                    throw new IllegalArgumentException("Methode non supportee : " + methode
                            + " /adoptants");
            }
        }

        throw new ResourceNotFoundException("Route inconnue : /" + String.join("/", segments));
    }





    private Reponse routesAuth(String methode, String[] segments, HttpExchange exchange)
            throws IOException {
        if (segments.length == 4 && "personnels".equals(segments[2])
                && "logout".equals(segments[3])) {
            if (!"POST".equals(methode)) {
                throw new IllegalArgumentException("Methode non supportee : " + methode
                        + " /auth/personnels/logout");
            }
            authController.deconnecterPersonnel(extraireToken(exchange));
            return new Reponse(204, "");
        }

        if (segments.length == 4 && "personnels".equals(segments[2])
                && "me".equals(segments[3])) {
            if (!"GET".equals(methode)) {
                throw new IllegalArgumentException("Methode non supportee : " + methode
                        + " /auth/personnels/me");
            }
            return new Reponse(200, gson.toJson(
                    authController.personnelCourant(extraireToken(exchange))));
        }

        if (segments.length == 4 && "login".equals(segments[3])) {
            if (!"POST".equals(methode)) {
                throw new IllegalArgumentException("Methode non supportee : " + methode
                        + " /auth/" + segments[2] + "/login");
            }

            LoginRequest request = lireCorps(exchange, LoginRequest.class);

            if ("adoptants".equals(segments[2])) {
                return new Reponse(200, gson.toJson(authController.connecterAdoptant(request)));
            }
            if ("personnels".equals(segments[2])) {
                return new Reponse(200, gson.toJson(authController.connecterPersonnel(request)));
            }
        }

        throw new ResourceNotFoundException("Route inconnue : /" + String.join("/", segments));
    }







    private Reponse routesDemandes(String methode, String[] segments, HttpExchange exchange)
            throws IOException {
        if (segments.length == 2) {
            switch (methode) {
                case "GET":
                    verifierPersonnel(exchange);
                    return new Reponse(200, gson.toJson(demandeAdoptionController.lister()));
                case "POST": {
                    DemandeAdoptionRequest request = lireCorps(exchange, DemandeAdoptionRequest.class);
                    return new Reponse(201, gson.toJson(demandeAdoptionController.creer(request)));
                }
                default:
                    throw new IllegalArgumentException("Methode non supportee : " + methode
                            + " /demandes");
            }
        }

        if (segments.length == 3) {
            int id = entier(segments[2]);
            switch (methode) {
                case "GET":
                    verifierPersonnel(exchange);
                    return new Reponse(200, gson.toJson(demandeAdoptionController.obtenir(id)));
                case "PUT": {
                    verifierPersonnel(exchange);
                    DemandeStatutRequest request = lireCorps(exchange, DemandeStatutRequest.class);
                    return new Reponse(200, gson.toJson(
                            demandeAdoptionController.modifierStatut(id, request)));
                }
                default:
                    throw new IllegalArgumentException("Methode non supportee : " + methode
                            + " /demandes/{id}");
            }
        }

        throw new ResourceNotFoundException("Route inconnue : /" + String.join("/", segments));
    }








    private Reponse routesDossiersMedicaux(String methode, String[] segments, HttpExchange exchange)
            throws IOException {
        Personnel personnel = verifierPersonnel(exchange);

        if (segments.length == 2) {
            switch (methode) {
                case "GET":
                    return new Reponse(200, gson.toJson(dossierMedicalController.lister()));
                case "POST": {
                    DossierMedicalRequest request = lireCorps(exchange, DossierMedicalRequest.class);
                    request.setPersonnelId(personnel.getId());
                    return new Reponse(201, gson.toJson(dossierMedicalController.creer(request)));
                }
                default:
                    throw new IllegalArgumentException("Methode non supportee : " + methode
                            + " /dossiers-medicaux");
            }
        }

        if (segments.length == 3) {
            int id = entier(segments[2]);
            switch (methode) {
                case "GET":
                    return new Reponse(200, gson.toJson(dossierMedicalController.obtenir(id)));
                case "PUT": {
                    DossierMedicalRequest request = lireCorps(exchange, DossierMedicalRequest.class);
                    request.setPersonnelId(personnel.getId());
                    return new Reponse(200, gson.toJson(
                            dossierMedicalController.modifier(id, request)));
                }
                case "DELETE":
                    dossierMedicalController.supprimer(id);
                    return new Reponse(204, "");
                default:
                    throw new IllegalArgumentException("Methode non supportee : " + methode
                            + " /dossiers-medicaux/{id}");
            }
        }

        throw new ResourceNotFoundException("Route inconnue : /" + String.join("/", segments));
    }








    private Reponse routesDons(String methode, String[] segments, HttpExchange exchange)
            throws IOException {
        if (segments.length == 2) {
            switch (methode) {
                case "GET":
                    verifierPersonnel(exchange);
                    return new Reponse(200, gson.toJson(donController.lister()));
                case "POST": {
                    Personnel personnel = verifierPersonnel(exchange);
                    DonRequest request = lireCorps(exchange, DonRequest.class);
                    request.setPersonnelId(personnel.getId());
                    return new Reponse(201, gson.toJson(donController.creer(request)));
                }
                default:
                    throw new IllegalArgumentException("Methode non supportee : " + methode + " /dons");
            }
        }

        if (segments.length == 3) {
            int id = entier(segments[2]);
            switch (methode) {
                case "GET":
                    verifierPersonnel(exchange);
                    return new Reponse(200, gson.toJson(donController.obtenir(id)));
                case "PUT": {
                    Personnel personnel = verifierPersonnel(exchange);
                    DonRequest request = lireCorps(exchange, DonRequest.class);
                    request.setPersonnelId(personnel.getId());
                    return new Reponse(200, gson.toJson(donController.modifier(id, request)));
                }
                case "DELETE":
                    verifierPersonnel(exchange);
                    donController.supprimer(id);
                    return new Reponse(204, "");
                default:
                    throw new IllegalArgumentException("Methode non supportee : " + methode
                            + " /dons/{id}");
            }
        }

        throw new ResourceNotFoundException("Route inconnue : /" + String.join("/", segments));
    }





    private Reponse routesAssistant(String methode, String[] segments, HttpExchange exchange)
            throws IOException {
        Personnel personnel = verifierPersonnel(exchange);

        if (segments.length == 3 && "status".equals(segments[2]) && "GET".equals(methode)) {
            return new Reponse(200, gson.toJson(assistantController.statut()));
        }

        if (segments.length == 3 && "chat".equals(segments[2]) && "POST".equals(methode)) {
            AssistantChatRequest request = lireCorps(exchange, AssistantChatRequest.class);
            return new Reponse(200, gson.toJson(assistantController.discuter(request, personnel)));
        }

        throw new ResourceNotFoundException("Route inconnue : /" + String.join("/", segments));
    }

    private Reponse routesInternal(String methode, String[] segments, HttpExchange exchange) {
        if (segments.length != 5 || !"assistant".equals(segments[2])) {
            throw new ResourceNotFoundException(
                    "Route inconnue : /" + String.join("/", segments));
        }
        if (!"GET".equals(methode)) {
            throw new IllegalArgumentException(
                    "Methode non supportee : " + methode + " /internal/assistant");
        }

        String ressource = segments[3];
        String action = segments[4];
        String operation = ressource + "/" + action;
        String portee = porteeInterne(operation);

        InternalRetrievalGuard guard;
        try {
            guard = internalRetrievalGuardSupplier.get();
        } catch (RuntimeException e) {
            throw new IllegalStateException("Service interne indisponible.", e);
        }
        guard.authorize(
                exchange.getRequestHeaders().getFirst(InternalRetrievalGuard.HEADER),
                portee);

        return switch (operation) {
            case "animals/summary" -> new Reponse(200,
                    gson.toJson(assistantRetrievalService.animalsSummary()));
            case "adoptions/pending" -> new Reponse(200,
                    gson.toJson(assistantRetrievalService.pendingAdoptions(
                            lireLimite(exchange))));
            case "medical/summary" -> new Reponse(200,
                    gson.toJson(assistantRetrievalService.medicalSummary(
                            lireLimite(exchange))));
            case "donations/summary" -> new Reponse(200,
                    gson.toJson(assistantRetrievalService.donationSummary()));
            default -> throw new ResourceNotFoundException("Route interne inconnue.");
        };
    }

    private String porteeInterne(String operation) {
        return switch (operation) {
            case "animals/summary" -> RetrievalScopes.ANIMALS_READ;
            case "adoptions/pending" -> RetrievalScopes.ADOPTIONS_READ;
            case "medical/summary" -> RetrievalScopes.MEDICAL_READ;
            case "donations/summary" -> RetrievalScopes.DONATIONS_READ;
            default -> throw new ResourceNotFoundException("Route interne inconnue.");
        };
    }

    private int lireLimite(HttpExchange exchange) {
        String query = exchange.getRequestURI().getRawQuery();
        if (query == null || query.isBlank()) {
            return AssistantRetrievalService.DEFAULT_LIST_ITEMS;
        }

        for (String part : query.split("&")) {
            int separator = part.indexOf('=');
            String nom = separator < 0 ? part : part.substring(0, separator);
            if (!"limit".equals(nom)) {
                continue;
            }
            String valeurBrute = separator < 0
                    ? ""
                    : URLDecoder.decode(part.substring(separator + 1),
                            StandardCharsets.UTF_8);
            int valeur;
            try {
                valeur = Integer.parseInt(valeurBrute);
            } catch (NumberFormatException e) {
                throw new IllegalArgumentException("Parametre limit invalide.");
            }
            if (valeur < 1) {
                throw new IllegalArgumentException("Parametre limit invalide.");
            }
            return AssistantRetrievalService.clampLimit(valeur);
        }
        return AssistantRetrievalService.DEFAULT_LIST_ITEMS;
    }

    private Reponse routesUploads(String methode, String[] segments, HttpExchange exchange)
            throws IOException {
        if (segments.length == 3 && "documents".equals(segments[2])) {
            if ("POST".equals(methode)) {
                return gererUploadDocument(exchange);
            }
            throw new IllegalArgumentException("Methode non supportee : " + methode + " /uploads/documents");
        }

        if ("GET".equals(methode)) {
            if (segments.length >= 3) {
                String sousDossier = segments[2];
                boolean animauxPublics = "animals".equals(sousDossier);
                boolean fichierRacinePublic = segments.length == 3 && estImagePublique(sousDossier);
                if (!animauxPublics && !fichierRacinePublic) {
                    verifierPersonnel(exchange);
                }
            }
            return gererTelechargement(segments);
        }

        throw new IllegalArgumentException("Methode non supportee : " + methode + " /uploads");
    }

    private boolean estImagePublique(String nomFichier) {
        if (nomFichier == null) {
            return false;
        }
        String lower = nomFichier.toLowerCase();
        return lower.endsWith(".jpg") || lower.endsWith(".jpeg")
                || lower.endsWith(".png") || lower.endsWith(".webp");
    }

    private Reponse gererUploadDocument(HttpExchange exchange) throws IOException {
        verifierPersonnel(exchange);

        String contentType = exchange.getRequestHeaders().getFirst("Content-Type");
        byte[] corpsBrut;
        try (InputStream input = exchange.getRequestBody()) {
            corpsBrut = input.readAllBytes();
        }

        if (corpsBrut.length == 0) {
            throw new IllegalArgumentException("Le document est vide.");
        }

        byte[] documentBytes = MultipartUtil.extraireFichier(corpsBrut, contentType);
        String cheminRelatif = imageUploadService.enregistrerDocument(documentBytes);

        record UploadDocumentDto(String documentUrl, String url) {
        }

        return new Reponse(200, gson.toJson(new UploadDocumentDto(cheminRelatif, cheminRelatif)));
    }

    private Reponse gererUpload(HttpExchange exchange) throws IOException {
        verifierPersonnel(exchange);

        String contentType = exchange.getRequestHeaders().getFirst("Content-Type");
        byte[] corpsBrut;
        try (InputStream input = exchange.getRequestBody()) {
            corpsBrut = input.readAllBytes();
        }

        if (corpsBrut.length == 0) {
            throw new IllegalArgumentException("L'image est vide.");
        }

        byte[] imageBytes = MultipartUtil.extraireFichier(corpsBrut, contentType);
        String cheminRelatif = imageUploadService.enregistrerImageAnimal(imageBytes);

        record UploadDto(String photoUrl, String url) {
        }

        return new Reponse(200, gson.toJson(new UploadDto(cheminRelatif, cheminRelatif)));
    }

    private Personnel verifierPersonnel(HttpExchange exchange) {
        return personnelService.validateSession(extraireToken(exchange));
    }

    private String extraireToken(HttpExchange exchange) {
        String authHeader = exchange.getRequestHeaders().getFirst("Authorization");
        if (authHeader == null || authHeader.isBlank() || !authHeader.startsWith("Bearer ")) {
            throw new SecurityException("Authentification requise.");
        }
        String token = authHeader.substring(7).trim();
        if (token.isBlank()) {
            throw new SecurityException("Authentification requise.");
        }
        return token;
    }

    private Reponse gererTelechargement(String[] segments) throws IOException {
        String sousDossier = "";
        String nomFichier = "";
        if (segments.length == 3) {
            nomFichier = segments[2];
        } else if (segments.length == 4) {
            sousDossier = segments[2];
            nomFichier = segments[3];
        } else {
            throw new ResourceNotFoundException("Fichier introuvable.");
        }

        if (nomFichier.contains("..") || nomFichier.contains("/") || nomFichier.contains("\\") ||
                sousDossier.contains("..") || sousDossier.contains("/") || sousDossier.contains("\\")) {
            throw new IllegalArgumentException("Chemin de fichier non autorise.");
        }

        Path uploadsRoot = UploadConfig.getUploadDir().normalize();
        Path target;
        if (!sousDossier.isBlank()) {
            target = uploadsRoot.resolve(sousDossier).resolve(nomFichier).normalize();
        } else {
            target = uploadsRoot.resolve(nomFichier).normalize();
        }

        if (!target.startsWith(uploadsRoot) || !Files.isRegularFile(target)) {
            throw new ResourceNotFoundException("Image introuvable : " + nomFichier);
        }

        String mime = ImageUploadService.getMimeType(nomFichier);
        byte[] bytes = Files.readAllBytes(target);
        return new Reponse(200, mime, bytes);
    }

    private <T> T lireCorps(HttpExchange exchange, Class<T> type) throws IOException {
        try (InputStream input = exchange.getRequestBody()) {
            String corps = new String(input.readAllBytes(), StandardCharsets.UTF_8);
            if (corps.isBlank()) {
                throw new IllegalArgumentException("Le corps JSON est obligatoire.");
            }
            try {
                T objet = gson.fromJson(corps, type);
                if (objet == null) {
                    throw new IllegalArgumentException("Le corps JSON est invalide.");
                }
                return objet;
            } catch (JsonParseException e) {
                throw new IllegalArgumentException("JSON invalide : " + e.getMessage());
            }
        }
    }

    private int entier(String valeur) {
        try {
            return Integer.parseInt(valeur);
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException("Identifiant invalide : " + valeur);
        }
    }

    private String messageErreur(Exception e) {
        String message = e.getMessage() == null ? "Erreur interne du serveur." : e.getMessage();
        return gson.toJson(new Erreur(message));
    }

    private void envoyerJson(HttpExchange exchange, int statut, String corpsJson) throws IOException {
        byte[] bytes = corpsJson == null ? new byte[0] : corpsJson.getBytes(StandardCharsets.UTF_8);
        envoyer(exchange, statut, "application/json; charset=utf-8", bytes);
    }

    private void appliquerCors(HttpExchange exchange) {
        exchange.getResponseHeaders().set("Access-Control-Allow-Origin", CorsConfig.origin());
        exchange.getResponseHeaders().set("Vary", "Origin");
    }

    private void envoyer(HttpExchange exchange, int statut, String contentType, byte[] bytes) throws IOException {
        appliquerCors(exchange);
        if (bytes != null && bytes.length > 0) {
            exchange.getResponseHeaders().set("Content-Type", contentType);
            exchange.sendResponseHeaders(statut, bytes.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(bytes);
            }
        } else {
            exchange.sendResponseHeaders(statut, -1);
            exchange.close();
        }
    }
}
