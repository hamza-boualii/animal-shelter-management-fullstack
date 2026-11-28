package tn.enicarthage.shelter.dto;

public class AssistantStatusResponse {

    private boolean disponible;
    private String modele;
    private String message;

    public AssistantStatusResponse() {
    }

    public AssistantStatusResponse(boolean disponible, String modele, String message) {
        this.disponible = disponible;
        this.modele = modele;
        this.message = message;
    }

    public boolean isDisponible() {
        return disponible;
    }

    public void setDisponible(boolean disponible) {
        this.disponible = disponible;
    }

    public String getModele() {
        return modele;
    }

    public void setModele(String modele) {
        this.modele = modele;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }
}
