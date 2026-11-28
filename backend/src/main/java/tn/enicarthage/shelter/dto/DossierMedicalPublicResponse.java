package tn.enicarthage.shelter.dto;

import tn.enicarthage.shelter.model.DossierMedical;

/**
 * DTO public pour le dossier médical.
 * Expose strictement et uniquement les 4 champs médicaux autorisés pour la consultation publique :
 * - Stérilisation
 * - Allergies
 * - Vaccins reçus
 * - Traitements en cours
 *
 * Les observations internes (description), documents médicaux (documentUrls)
 * et photos médicales (photoUrls) sont rigoureusement exclus et réservés au personnel.
 */
public class DossierMedicalPublicResponse {

    private int id;
    private int animalId;
    private Boolean sterilise;
    private String allergies;
    private String vaccinsRecus;
    private String traitementsEnCours;

    public DossierMedicalPublicResponse() {
    }

    public static DossierMedicalPublicResponse from(DossierMedical dossier) {
        if (dossier == null) {
            return null;
        }
        DossierMedicalPublicResponse response = new DossierMedicalPublicResponse();
        response.setId(dossier.getId());
        response.setAnimalId(dossier.getAnimalId());
        response.setSterilise(dossier.getSterilise());
        response.setAllergies(dossier.getAllergies());
        response.setVaccinsRecus(dossier.getVaccinsRecus());
        response.setTraitementsEnCours(dossier.getTraitementsEnCours());
        return response;
    }

    public int getId() {
        return id;
    }

    public void setId(int id) {
        this.id = id;
    }

    public int getAnimalId() {
        return animalId;
    }

    public void setAnimalId(int animalId) {
        this.animalId = animalId;
    }

    public Boolean getSterilise() {
        return sterilise;
    }

    public Boolean isSterilise() {
        return sterilise;
    }

    public void setSterilise(Boolean sterilise) {
        this.sterilise = sterilise;
    }

    public String getAllergies() {
        return allergies;
    }

    public void setAllergies(String allergies) {
        this.allergies = allergies;
    }

    public String getVaccinsRecus() {
        return vaccinsRecus;
    }

    public void setVaccinsRecus(String vaccinsRecus) {
        this.vaccinsRecus = vaccinsRecus;
    }

    public String getTraitementsEnCours() {
        return traitementsEnCours;
    }

    public void setTraitementsEnCours(String traitementsEnCours) {
        this.traitementsEnCours = traitementsEnCours;
    }
}
