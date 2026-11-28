package tn.enicarthage.shelter.dto;

import java.time.LocalDate;

import tn.enicarthage.shelter.model.Adoptant;
import tn.enicarthage.shelter.model.DemandeAdoption;
import tn.enicarthage.shelter.model.StatutDemande;

public class DemandeAdoptionResponse {

    private int id;
    private int animalId;
    private int adoptantId;
    private String nomAdoptant;
    private String prenomAdoptant;
    private String emailAdoptant;
    private String telephoneAdoptant;
    private LocalDate dateDemande;
    private StatutDemande statut;
    private String motif;

    public DemandeAdoptionResponse() {
    }

    public static DemandeAdoptionResponse from(DemandeAdoption demande) {
        DemandeAdoptionResponse response = new DemandeAdoptionResponse();
        response.setId(demande.getId());
        response.setAnimalId(demande.getAnimalId());
        response.setAdoptantId(demande.getAdoptantId());
        response.setDateDemande(demande.getDateDemande());
        response.setStatut(demande.getStatut());
        response.setMotif(demande.getMotif());
        return response;
    }

    public void enrichirAvec(Adoptant adoptant) {
        if (adoptant == null) {
            return;
        }
        this.nomAdoptant = adoptant.getNom();
        this.prenomAdoptant = adoptant.getPrenom();
        this.emailAdoptant = adoptant.getEmail();
        this.telephoneAdoptant = adoptant.getTelephone();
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

    public int getAdoptantId() {
        return adoptantId;
    }

    public void setAdoptantId(int adoptantId) {
        this.adoptantId = adoptantId;
    }

    public String getNomAdoptant() {
        return nomAdoptant;
    }

    public void setNomAdoptant(String nomAdoptant) {
        this.nomAdoptant = nomAdoptant;
    }

    public String getPrenomAdoptant() {
        return prenomAdoptant;
    }

    public void setPrenomAdoptant(String prenomAdoptant) {
        this.prenomAdoptant = prenomAdoptant;
    }

    public String getEmailAdoptant() {
        return emailAdoptant;
    }

    public void setEmailAdoptant(String emailAdoptant) {
        this.emailAdoptant = emailAdoptant;
    }

    public String getTelephoneAdoptant() {
        return telephoneAdoptant;
    }

    public void setTelephoneAdoptant(String telephoneAdoptant) {
        this.telephoneAdoptant = telephoneAdoptant;
    }

    public LocalDate getDateDemande() {
        return dateDemande;
    }

    public void setDateDemande(LocalDate dateDemande) {
        this.dateDemande = dateDemande;
    }

    public StatutDemande getStatut() {
        return statut;
    }

    public void setStatut(StatutDemande statut) {
        this.statut = statut;
    }

    public String getMotif() {
        return motif;
    }

    public void setMotif(String motif) {
        this.motif = motif;
    }
}
