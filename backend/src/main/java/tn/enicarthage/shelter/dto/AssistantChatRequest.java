package tn.enicarthage.shelter.dto;

import java.util.List;

public class AssistantChatRequest {

    private List<AssistantMessage> messages;

    public List<AssistantMessage> getMessages() {
        return messages;
    }

    public void setMessages(List<AssistantMessage> messages) {
        this.messages = messages;
    }
}
