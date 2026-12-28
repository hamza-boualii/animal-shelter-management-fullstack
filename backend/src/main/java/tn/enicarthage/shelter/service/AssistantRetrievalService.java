package tn.enicarthage.shelter.service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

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
import tn.enicarthage.shelter.model.StatutAnimal;
import tn.enicarthage.shelter.model.StatutDemande;
import tn.enicarthage.shelter.model.TypeDon;

/**
 * Builds the deliberately narrow read-only responses served by the internal
 * retrieval API. It reuses the existing DAO reads but never returns their raw
 * models, and it never exposes adopter or donor personal information.
 */
public class AssistantRetrievalService {

    public static final int DEFAULT_LIST_ITEMS = 10;
    public static final int MAX_LIST_ITEMS = 20;
    static final int MAX_TEXT_CHARS = 200;

    private final AnimalDAO animalDAO;
    private final DemandeAdoptionDAO demandeDAO;
    private final DossierMedicalDAO dossierDAO;
    private final DonDAO donDAO;

    public AssistantRetrievalService() {
        this(new AnimalDAO(), new DemandeAdoptionDAO(),
                new DossierMedicalDAO(), new DonDAO());
    }

    public AssistantRetrievalService(AnimalDAO animalDAO, DemandeAdoptionDAO demandeDAO,
            DossierMedicalDAO dossierDAO, DonDAO donDAO) {
        this.animalDAO = animalDAO;
        this.demandeDAO = demandeDAO;
        this.dossierDAO = dossierDAO;
        this.donDAO = donDAO;
    }

    public AnimalsSummaryResponse animalsSummary() {
        List<Animal> animaux = animalDAO.findAll();
        Map<String, Integer> byStatus = new LinkedHashMap<>();
        for (StatutAnimal statut : StatutAnimal.values()) {
            byStatus.put(statut.name(), 0);
        }
        for (Animal animal : animaux) {
            if (animal.getStatut() != null) {
                byStatus.merge(animal.getStatut().name(), 1, Integer::sum);
            }
        }
        return new AnimalsSummaryResponse(animaux.size(), byStatus);
    }

    public PendingAdoptionsResponse pendingAdoptions(int limit) {
        int safeLimit = clampLimit(limit);
        List<DemandeAdoption> pending = new ArrayList<>();
        for (DemandeAdoption demande : demandeDAO.findAll()) {
            if (demande.getStatut() == StatutDemande.EN_ATTENTE) {
                pending.add(demande);
            }
        }
        pending.sort(Comparator
                .<DemandeAdoption, java.time.LocalDate>comparing(
                        DemandeAdoption::getDateDemande,
                        Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparingInt(DemandeAdoption::getId));

        Map<Integer, Animal> animaux = animalIndex();
        List<PendingAdoptionsResponse.PendingAdoptionItem> items = new ArrayList<>();
        for (int i = 0; i < pending.size() && i < safeLimit; i++) {
            DemandeAdoption demande = pending.get(i);
            Animal animal = animaux.get(demande.getAnimalId());
            items.add(new PendingAdoptionsResponse.PendingAdoptionItem(
                    demande.getId(),
                    demande.getAnimalId(),
                    animal == null ? null : animal.getNom(),
                    animal == null || animal.getEspece() == null
                            ? null
                            : animal.getEspece().name(),
                    demande.getDateDemande()
            ));
        }
        return new PendingAdoptionsResponse(pending.size(), items.size(), items);
    }

    public MedicalSummaryResponse medicalSummary(int limit) {
        int safeLimit = clampLimit(limit);
        List<DossierMedical> dossiers = dossierDAO.findAll();
        Map<Integer, Animal> animaux = animalIndex();

        int active = 0;
        int allergies = 0;
        int sterilised = 0;
        List<DossierMedical> relevant = new ArrayList<>();
        for (DossierMedical dossier : dossiers) {
            boolean hasTreatment = hasText(dossier.getTraitementsEnCours());
            boolean hasAllergies = hasText(dossier.getAllergies());
            if (hasTreatment) {
                active++;
            }
            if (hasAllergies) {
                allergies++;
            }
            if (Boolean.TRUE.equals(dossier.getSterilise())) {
                sterilised++;
            }
            if (hasTreatment || hasAllergies) {
                relevant.add(dossier);
            }
        }
        relevant.sort(Comparator.comparingInt(DossierMedical::getId).reversed());

        List<MedicalSummaryResponse.MedicalCaseItem> items = new ArrayList<>();
        for (int i = 0; i < relevant.size() && i < safeLimit; i++) {
            DossierMedical dossier = relevant.get(i);
            Animal animal = animaux.get(dossier.getAnimalId());
            items.add(new MedicalSummaryResponse.MedicalCaseItem(
                    dossier.getAnimalId(),
                    animal == null ? null : animal.getNom(),
                    truncate(dossier.getTraitementsEnCours()),
                    truncate(dossier.getAllergies()),
                    dossier.getSterilise()
            ));
        }
        return new MedicalSummaryResponse(
                dossiers.size(), active, allergies, sterilised, items);
    }

    public DonationSummaryResponse donationSummary() {
        int moneyDonations = 0;
        int inKindDonations = 0;
        BigDecimal totalMoney = BigDecimal.ZERO;
        List<Don> dons = donDAO.findAll();
        for (Don don : dons) {
            if (don.getTypeDon() == TypeDon.ARGENT) {
                moneyDonations++;
                if (don.getValeur() != null) {
                    totalMoney = totalMoney.add(don.getValeur());
                }
            } else if (don.getTypeDon() == TypeDon.NATURE) {
                inKindDonations++;
            }
        }
        return new DonationSummaryResponse(
                dons.size(), moneyDonations, inKindDonations, totalMoney);
    }

    public static int clampLimit(int limit) {
        if (limit < 1) {
            return DEFAULT_LIST_ITEMS;
        }
        return Math.min(limit, MAX_LIST_ITEMS);
    }

    private Map<Integer, Animal> animalIndex() {
        Map<Integer, Animal> index = new HashMap<>();
        for (Animal animal : animalDAO.findAll()) {
            index.put(animal.getId(), animal);
        }
        return index;
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private static String truncate(String value) {
        if (!hasText(value)) {
            return null;
        }
        String trimmed = value.trim();
        if (trimmed.length() <= MAX_TEXT_CHARS) {
            return trimmed;
        }
        return trimmed.substring(0, MAX_TEXT_CHARS) + "...";
    }
}
