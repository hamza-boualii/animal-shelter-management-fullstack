package tn.enicarthage.shelter.dto;

import java.util.List;

public class AssistantChatRequest {

    private List<AssistantMessage> messages;
    private String contexte;
    private String model;

    public List<AssistantMessage> getMessages() {
        return messages;
    }

    public void setMessages(List<AssistantMessage> messages) {
        this.messages = messages;
    }

    public String getContexte() {
        return contexte;
    }

    public void setContexte(String contexte) {
        this.contexte = contexte;
    }

    public String getModel() {
        return model;
    }

    public void setModel(String model) {
        this.model = model;
    }
}
