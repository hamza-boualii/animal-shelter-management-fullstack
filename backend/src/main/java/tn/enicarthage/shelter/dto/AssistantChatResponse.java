package tn.enicarthage.shelter.dto;

public class AssistantChatResponse {

    private String reponse;
    private String modele;

    public AssistantChatResponse() {
    }

    public AssistantChatResponse(String reponse, String modele) {
        this.reponse = reponse;
        this.modele = modele;
    }

    public String getReponse() {
        return reponse;
    }

    public void setReponse(String reponse) {
        this.reponse = reponse;
    }

    public String getModele() {
        return modele;
    }

    public void setModele(String modele) {
        this.modele = modele;
    }
}
