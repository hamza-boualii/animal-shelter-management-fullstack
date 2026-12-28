package tn.enicarthage.shelter.router;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Map;

import javax.crypto.SecretKey;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.sun.net.httpserver.HttpServer;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import tn.enicarthage.shelter.dao.AnimalDAO;
import tn.enicarthage.shelter.dao.DemandeAdoptionDAO;
import tn.enicarthage.shelter.dao.DonDAO;
import tn.enicarthage.shelter.dao.DossierMedicalDAO;
import tn.enicarthage.shelter.dto.retrieval.PendingAdoptionsResponse;
import tn.enicarthage.shelter.model.Animal;
import tn.enicarthage.shelter.model.DemandeAdoption;
import tn.enicarthage.shelter.model.Don;
import tn.enicarthage.shelter.model.DossierMedical;
import tn.enicarthage.shelter.model.Espece;
import tn.enicarthage.shelter.model.StatutAnimal;
import tn.enicarthage.shelter.model.StatutDemande;
import tn.enicarthage.shelter.model.TypeDon;
import tn.enicarthage.shelter.security.InternalRetrievalGuard;
import tn.enicarthage.shelter.security.RetrievalScopes;
import tn.enicarthage.shelter.security.RetrievalTokenService;
import tn.enicarthage.shelter.security.RetrievalTokenVerifier;
import tn.enicarthage.shelter.service.AssistantRetrievalService;

public class RetrievalEndpointsTest {

    private static final byte[] SECRET = "0123456789abcdef0123456789abcdef"
            .getBytes(StandardCharsets.UTF_8);
    private static final int PERSONNEL_ID = 42;

    private HttpServer server;
    private RetrievalTokenService tokenService;

    @BeforeEach
    void startServer() throws IOException {
        tokenService = new RetrievalTokenService(SECRET, 60);

        RetrievalTokenVerifier verifier = new RetrievalTokenVerifier(SECRET, 5, 120);
        InternalRetrievalGuard guard = new InternalRetrievalGuard(
                verifier, personnelId -> personnelId == PERSONNEL_ID);

        Router router = new Router(() -> guard, service());
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", router::dispatcher);
        server.start();
    }

    @AfterEach
    void stopServer() {
        server.stop(0);
    }

    @Test
    void animalsSummaryIsNarrowAndRequiresAValidToken() throws Exception {
        HttpResponse<String> response = get(
                "/internal/assistant/animals/summary", allScopes());

        assertEquals(200, response.statusCode());
        JsonObject body = json(response);
        assertEquals(3, body.get("total").getAsInt());
        assertEquals(2, body.getAsJsonObject("byStatus").get("DISPONIBLE").getAsInt());
        assertEquals(1, body.getAsJsonObject("byStatus").get("ADOPTE").getAsInt());
        assertFalse(body.has("personnelId"));
        assertFalse(body.toString().contains("description"));
        assertFalse(body.toString().contains("photoUrl"));
    }

    @Test
    void pendingAdoptionsAreLimitedAndExposeNoAdopterData() throws Exception {
        HttpResponse<String> response = get(
                "/internal/assistant/adoptions/pending?limit=1", allScopes());

        assertEquals(200, response.statusCode());
        JsonObject body = json(response);
        assertEquals(25, body.get("pendingCount").getAsInt());
        assertEquals(1, body.get("returnedCount").getAsInt());
        assertEquals(1, body.getAsJsonArray("items").size());
        String text = body.toString();
        assertFalse(text.contains("adoptant"));
        assertFalse(text.contains("email"));
        assertFalse(text.contains("telephone"));
        assertFalse(text.contains("motif"));
    }

    @Test
    void pendingAdoptionLimitIsCappedAtTwenty() throws Exception {
        HttpResponse<String> response = get(
                "/internal/assistant/adoptions/pending?limit=1000", allScopes());

        assertEquals(200, response.statusCode());
        JsonObject body = json(response);
        assertEquals(25, body.get("pendingCount").getAsInt());
        assertEquals(20, body.get("returnedCount").getAsInt());
        assertEquals(20, body.getAsJsonArray("items").size());
    }

    @Test
    void invalidLimitIsRejected() throws Exception {
        HttpResponse<String> response = get(
                "/internal/assistant/adoptions/pending?limit=0", allScopes());

        assertEquals(400, response.statusCode());
        assertTrue(response.body().contains("limit invalide"));
    }

    @Test
    void medicalSummaryExcludesClinicalFreeTextAndPersonnel() throws Exception {
        HttpResponse<String> response = get(
                "/internal/assistant/medical/summary", allScopes());

        assertEquals(200, response.statusCode());
        JsonObject body = json(response);
        assertEquals(3, body.get("totalCases").getAsInt());
        assertEquals(1, body.get("withActiveTreatment").getAsInt());
        assertEquals(1, body.get("withAllergies").getAsInt());
        assertFalse(body.has("personnelId"));
        assertFalse(body.toString().contains("description"));
        assertFalse(body.toString().contains("documentUrls"));
        assertFalse(body.toString().contains("photoUrls"));
    }

    @Test
    void donationSummaryExposesOnlyAggregates() throws Exception {
        HttpResponse<String> response = get(
                "/internal/assistant/donations/summary", allScopes());

        assertEquals(200, response.statusCode());
        JsonObject body = json(response);
        assertEquals(3, body.get("totalDonations").getAsInt());
        assertEquals(2, body.get("moneyDonations").getAsInt());
        assertEquals(1, body.get("inKindDonations").getAsInt());
        assertEquals(0, new BigDecimal("150.00").compareTo(
                body.get("totalMoneyAmount").getAsBigDecimal()));
        assertFalse(body.toString().contains("Donateur"));
        assertFalse(body.toString().contains("telephone"));
    }

    @Test
    void missingRetrievalTokenIsRejected() throws Exception {
        HttpResponse<String> response = get(
                "/internal/assistant/animals/summary", null);

        assertEquals(401, response.statusCode());
        assertTrue(response.body().contains("Authentification requise."));
    }

    @Test
    void bearerSessionTokenAloneIsNotAccepted() throws Exception {
        HttpResponse<String> response = get(
                "/internal/assistant/animals/summary", null,
                "Bearer a-personnel-session-token");

        assertEquals(401, response.statusCode());
        assertFalse(response.body().contains("a-personnel-session-token"));
    }

    @Test
    void aTokenWithTheWrongScopeIsForbidden() throws Exception {
        String token = tokenService.mint(42, List.of(RetrievalScopes.ANIMALS_READ));

        HttpResponse<String> response = get(
                "/internal/assistant/adoptions/pending", token);

        assertEquals(403, response.statusCode());
        assertTrue(response.body().contains("Acces refuse."));
    }

    @Test
    void expiredTokenIsRejected() throws Exception {
        String token = tokenService.mint(42, RetrievalScopes.ASSISTANT_READ,
                Instant.now().minusSeconds(120));

        HttpResponse<String> response = get(
                "/internal/assistant/animals/summary", token);

        assertEquals(401, response.statusCode());
    }

    @Test
    void wrongAudienceIsRejected() throws Exception {
        String token = wrongAudienceToken();

        HttpResponse<String> response = get(
                "/internal/assistant/animals/summary", token);

        assertEquals(401, response.statusCode());
    }

    @Test
    void wrongSignatureIsRejected() throws Exception {
        String otherSecret = "fedcba9876543210fedcba9876543210";
        String token = new RetrievalTokenService(
                otherSecret.getBytes(StandardCharsets.UTF_8), 60)
                .mint(42, RetrievalScopes.ASSISTANT_READ);

        HttpResponse<String> response = get(
                "/internal/assistant/animals/summary", token);

        assertEquals(401, response.statusCode());
        assertFalse(response.body().contains(token));
    }

    @Test
    void personnelIdentityCannotBeSpoofedByQueryOrHeaders() throws Exception {
        HttpResponse<String> accepted = getWithHeaders(
                "/internal/assistant/animals/summary?personnelId=99", allScopes(),
                Map.of("X-Personnel-Id", "99", "X-Role", "ADMIN"));
        HttpResponse<String> rejected = getWithHeaders(
                "/internal/assistant/animals/summary?personnelId=42",
                tokenService.mint(99, RetrievalScopes.ASSISTANT_READ),
                Map.of("X-Personnel-Id", "42", "X-Role", "PERSONNEL"));

        assertEquals(200, accepted.statusCode());
        assertEquals(401, rejected.statusCode());
        assertFalse(rejected.body().contains("personnelId"));
    }

    @Test
    void nonGetRequestsAreRejected() throws Exception {
        for (String method : List.of("POST", "PUT", "PATCH", "DELETE")) {
            HttpResponse<String> response = request(
                    method, "/internal/assistant/animals/summary", allScopes());

            assertEquals(400, response.statusCode(), method);
        }
    }

    @Test
    void unknownInternalRouteIsNotFound() throws Exception {
        HttpResponse<String> response = get(
                "/internal/assistant/unknown", allScopes());

        assertEquals(404, response.statusCode());
    }

    private String allScopes() {
        return tokenService.mint(PERSONNEL_ID, RetrievalScopes.ASSISTANT_READ);
    }

    private String wrongAudienceToken() {
        Instant now = Instant.now();
        SecretKey key = Keys.hmacShaKeyFor(SECRET);
        return Jwts.builder()
                .issuer("rafiq-java")
                .audience().add("rafiq-ai-service").and()
                .subject("42")
                .claim("role", "PERSONNEL")
                .claim("scope", RetrievalScopes.ANIMALS_READ)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusSeconds(60)))
                .id("wrong-audience")
                .signWith(key, Jwts.SIG.HS256)
                .compact();
    }

    private HttpResponse<String> get(String path, String retrievalToken)
            throws Exception {
        return get(path, retrievalToken, null);
    }

    private HttpResponse<String> get(String path, String retrievalToken,
            String authorization) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder().uri(uri(path)).GET();
        if (retrievalToken != null) {
            builder.header(InternalRetrievalGuard.HEADER, retrievalToken);
        }
        if (authorization != null) {
            builder.header("Authorization", authorization);
        }
        return HttpClient.newHttpClient().send(builder.build(),
                HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
    }

    private HttpResponse<String> getWithHeaders(String path, String retrievalToken,
            Map<String, String> extraHeaders) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder().uri(uri(path)).GET();
        if (retrievalToken != null) {
            builder.header(InternalRetrievalGuard.HEADER, retrievalToken);
        }
        for (Map.Entry<String, String> header : extraHeaders.entrySet()) {
            builder.header(header.getKey(), header.getValue());
        }
        return HttpClient.newHttpClient().send(builder.build(),
                HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
    }

    private HttpResponse<String> request(String method, String path,
            String retrievalToken) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder()
                .uri(uri(path))
                .method(method, HttpRequest.BodyPublishers.noBody());
        if (retrievalToken != null) {
            builder.header(InternalRetrievalGuard.HEADER, retrievalToken);
        }
        return HttpClient.newHttpClient().send(builder.build(),
                HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
    }

    private URI uri(String path) {
        return URI.create("http://127.0.0.1:" + server.getAddress().getPort() + path);
    }

    private JsonObject json(HttpResponse<String> response) {
        return JsonParser.parseString(response.body()).getAsJsonObject();
    }

    private static AssistantRetrievalService service() {
        List<Animal> animaux = List.of(
                animal(1, "Milo", StatutAnimal.DISPONIBLE, Espece.CHAT),
                animal(2, "Rex", StatutAnimal.DISPONIBLE, Espece.CHIEN),
                animal(3, "Nina", StatutAnimal.ADOPTE, Espece.CHAT));

        List<DemandeAdoption> demandes = new ArrayList<>();
        for (int i = 0; i < 25; i++) {
            demandes.add(demande(100 + i, 1,
                    LocalDate.of(2026, 12, 1).plusDays(i % 5),
                    StatutDemande.EN_ATTENTE));
        }
        demandes.add(demande(99, 2, LocalDate.of(2026, 11, 1), StatutDemande.ACCEPTEE));

        List<DossierMedical> dossiers = List.of(
                dossier(1, 1, true, "Antibiotiques", null),
                dossier(2, 2, false, null, "Pollen"),
                dossier(3, 3, null, null, null));

        List<Don> dons = List.of(
                don(TypeDon.ARGENT, new BigDecimal("100.50")),
                don(TypeDon.ARGENT, new BigDecimal("49.50")),
                don(TypeDon.NATURE, null));

        return new AssistantRetrievalService(
                new StubAnimalDAO(animaux),
                new StubDemandeDAO(demandes),
                new StubDossierDAO(dossiers),
                new StubDonDAO(dons));
    }

    private static Animal animal(int id, String nom, StatutAnimal statut, Espece espece) {
        Animal animal = new Animal();
        animal.setId(id);
        animal.setNom(nom);
        animal.setStatut(statut);
        animal.setEspece(espece);
        return animal;
    }

    private static DemandeAdoption demande(int id, int animalId, LocalDate date,
            StatutDemande statut) {
        DemandeAdoption demande = new DemandeAdoption();
        demande.setId(id);
        demande.setAnimalId(animalId);
        demande.setDateDemande(date);
        demande.setStatut(statut);
        demande.setMotif("private motivation");
        return demande;
    }

    private static DossierMedical dossier(int id, int animalId, Boolean sterilise,
            String traitements, String allergies) {
        DossierMedical dossier = new DossierMedical();
        dossier.setId(id);
        dossier.setAnimalId(animalId);
        dossier.setSterilise(sterilise);
        dossier.setTraitementsEnCours(traitements);
        dossier.setAllergies(allergies);
        dossier.setDescription("private clinical description");
        return dossier;
    }

    private static Don don(TypeDon type, BigDecimal valeur) {
        Don don = new Don();
        don.setTypeDon(type);
        don.setValeur(valeur);
        don.setNomDonateur("Private Donor");
        don.setTelephoneDonateur("00000000");
        return don;
    }

    private static final class StubAnimalDAO extends AnimalDAO {
        private final List<Animal> animaux;

        private StubAnimalDAO(List<Animal> animaux) {
            this.animaux = animaux;
        }

        @Override
        public List<Animal> findAll() {
            return animaux;
        }
    }

    private static final class StubDemandeDAO extends DemandeAdoptionDAO {
        private final List<DemandeAdoption> demandes;

        private StubDemandeDAO(List<DemandeAdoption> demandes) {
            this.demandes = demandes;
        }

        @Override
        public List<DemandeAdoption> findAll() {
            return demandes;
        }
    }

    private static final class StubDossierDAO extends DossierMedicalDAO {
        private final List<DossierMedical> dossiers;

        private StubDossierDAO(List<DossierMedical> dossiers) {
            this.dossiers = dossiers;
        }

        @Override
        public List<DossierMedical> findAll() {
            return dossiers;
        }
    }

    private static final class StubDonDAO extends DonDAO {
        private final List<Don> dons;

        private StubDonDAO(List<Don> dons) {
            this.dons = dons;
        }

        @Override
        public List<Don> findAll() {
            return dons;
        }
    }
}
