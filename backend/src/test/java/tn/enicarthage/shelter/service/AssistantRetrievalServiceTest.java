package tn.enicarthage.shelter.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.Test;

import tn.enicarthage.shelter.dao.AnimalDAO;
import tn.enicarthage.shelter.dao.DemandeAdoptionDAO;
import tn.enicarthage.shelter.dao.DonDAO;
import tn.enicarthage.shelter.dao.DossierMedicalDAO;
import tn.enicarthage.shelter.dto.retrieval.AnimalsSummaryResponse;
import tn.enicarthage.shelter.dto.retrieval.DonationSummaryResponse;
import tn.enicarthage.shelter.dto.retrieval.MedicalSummaryResponse;
import tn.enicarthage.shelter.dto.retrieval.PendingAdoptionsResponse;
import tn.enicarthage.shelter.model.Animal;
import tn.enicarthage.shelter.model.DemandeAdoption;
import tn.enicarthage.shelter.model.Don;
import tn.enicarthage.shelter.model.DossierMedical;
import tn.enicarthage.shelter.model.Espece;
import tn.enicarthage.shelter.model.StatutAnimal;
import tn.enicarthage.shelter.model.StatutDemande;
import tn.enicarthage.shelter.model.TypeDon;

public class AssistantRetrievalServiceTest {

    @Test
    void animalsSummaryCountsEveryStatusAndIgnoresDetails() {
        AssistantRetrievalService service = service(
                List.of(
                        animal(1, "Milo", StatutAnimal.DISPONIBLE, Espece.CHAT),
                        animal(2, "Nina", StatutAnimal.ADOPTE, Espece.CHAT),
                        animal(3, "Rex", StatutAnimal.DISPONIBLE, Espece.CHIEN)),
                List.of(), List.of(), List.of());

        AnimalsSummaryResponse response = service.animalsSummary();

        assertEquals(3, response.total());
        assertEquals(2, response.byStatus().get("DISPONIBLE"));
        assertEquals(1, response.byStatus().get("ADOPTE"));
        assertEquals(0, response.byStatus().get("EN_ATTENTE_ADOPTION"));
        assertEquals(0, response.byStatus().get("EN_SOIN"));
    }

    @Test
    void pendingAdoptionsAreFilteredSortedAndLimited() {
        AssistantRetrievalService service = service(
                List.of(
                        animal(1, "Milo", StatutAnimal.DISPONIBLE, Espece.CHAT),
                        animal(2, "Rex", StatutAnimal.DISPONIBLE, Espece.CHIEN)),
                List.of(
                        demande(10, 1, LocalDate.of(2026, 12, 2), StatutDemande.EN_ATTENTE),
                        demande(11, 2, LocalDate.of(2026, 12, 1), StatutDemande.EN_ATTENTE),
                        demande(12, 1, LocalDate.of(2026, 11, 1), StatutDemande.ACCEPTEE),
                        demande(13, 99, LocalDate.of(2026, 12, 3), StatutDemande.EN_ATTENTE)),
                List.of(), List.of());

        PendingAdoptionsResponse response = service.pendingAdoptions(2);

        assertEquals(3, response.pendingCount());
        assertEquals(2, response.returnedCount());
        assertEquals(11, response.items().get(0).id());
        assertEquals("Rex", response.items().get(0).animalName());
        assertEquals("CHIEN", response.items().get(0).animalSpecies());
        assertEquals(10, response.items().get(1).id());
        assertEquals("Milo", response.items().get(1).animalName());
    }

    @Test
    void pendingAdoptionWithMissingAnimalStillReturnsTheRequest() {
        AssistantRetrievalService service = service(
                List.of(),
                List.of(demande(10, 99, LocalDate.of(2026, 12, 2),
                        StatutDemande.EN_ATTENTE)),
                List.of(), List.of());

        PendingAdoptionsResponse response = service.pendingAdoptions(10);

        assertEquals(1, response.returnedCount());
        assertNull(response.items().get(0).animalName());
        assertNull(response.items().get(0).animalSpecies());
    }

    @Test
    void medicalSummaryReturnsAggregatesAndTruncatedCases() {
        DossierMedical longTreatment = dossier(1, 1, true,
                "x".repeat(AssistantRetrievalService.MAX_TEXT_CHARS + 50), null);
        DossierMedical allergy = dossier(2, 2, false, null, "Pollen");
        DossierMedical empty = dossier(3, 3, null, null, null);

        AssistantRetrievalService service = service(
                List.of(
                        animal(1, "Milo", StatutAnimal.EN_SOIN, Espece.CHAT),
                        animal(2, "Rex", StatutAnimal.DISPONIBLE, Espece.CHIEN),
                        animal(3, "Nina", StatutAnimal.DISPONIBLE, Espece.CHAT)),
                List.of(),
                List.of(longTreatment, allergy, empty),
                List.of());

        MedicalSummaryResponse response = service.medicalSummary(10);

        assertEquals(3, response.totalCases());
        assertEquals(1, response.withActiveTreatment());
        assertEquals(1, response.withAllergies());
        assertEquals(1, response.sterilised());
        assertEquals(2, response.items().size());
        assertEquals(2, response.items().get(0).animalId());
        assertEquals("Pollen", response.items().get(0).allergies());
        assertEquals(1, response.items().get(1).animalId());
        assertTrue(response.items().get(1).treatments().endsWith("..."));
        assertTrue(response.items().get(1).treatments().length()
                <= AssistantRetrievalService.MAX_TEXT_CHARS + 3);
    }

    @Test
    void donationSummaryAggregatesMoneyAndInKindWithoutDonorDetails() {
        Don moneyOne = don(TypeDon.ARGENT, new BigDecimal("100.50"));
        Don moneyTwo = don(TypeDon.ARGENT, new BigDecimal("49.50"));
        Don inKind = don(TypeDon.NATURE, null);

        AssistantRetrievalService service = service(
                List.of(), List.of(), List.of(), List.of(moneyOne, moneyTwo, inKind));

        DonationSummaryResponse response = service.donationSummary();

        assertEquals(3, response.totalDonations());
        assertEquals(2, response.moneyDonations());
        assertEquals(1, response.inKindDonations());
        assertEquals(new BigDecimal("150.00"), response.totalMoneyAmount());
    }

    @Test
    void listLimitsAreClampedToTheHardMaximum() {
        assertEquals(AssistantRetrievalService.DEFAULT_LIST_ITEMS,
                AssistantRetrievalService.clampLimit(0));
        assertEquals(1, AssistantRetrievalService.clampLimit(1));
        assertEquals(AssistantRetrievalService.MAX_LIST_ITEMS,
                AssistantRetrievalService.clampLimit(1000));
    }

    @Test
    void aggregateResponsesExposeNoPersonalOrFreeTextFields() {
        for (var component : AnimalsSummaryResponse.class.getRecordComponents()) {
            assertFalse(component.getName().toLowerCase().contains("personnel"));
        }
        for (var component : PendingAdoptionsResponse.class.getRecordComponents()) {
            String name = component.getName().toLowerCase();
            assertFalse(name.contains("adoptant"));
            assertFalse(name.contains("email"));
            assertFalse(name.contains("telephone"));
        }
        for (var component : DonationSummaryResponse.class.getRecordComponents()) {
            String name = component.getName().toLowerCase();
            assertFalse(name.contains("donateur"));
            assertFalse(name.contains("telephone"));
        }
    }

    private static AssistantRetrievalService service(
            List<Animal> animaux,
            List<DemandeAdoption> demandes,
            List<DossierMedical> dossiers,
            List<Don> dons) {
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
