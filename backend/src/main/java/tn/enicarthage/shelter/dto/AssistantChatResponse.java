package tn.enicarthage.shelter.dto;

public class AssistantChatResponse {

    private String contenu;
    private String modele;

    public AssistantChatResponse() {
    }

    public AssistantChatResponse(String contenu, String modele) {
        this.contenu = contenu;
        this.modele = modele;
    }

    public String getContenu() {
        return contenu;
    }

    public void setContenu(String contenu) {
        this.contenu = contenu;
    }

    public String getModele() {
        return modele;
    }

    public void setModele(String modele) {
        this.modele = modele;
    }
}
