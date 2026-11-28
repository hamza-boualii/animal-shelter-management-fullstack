package tn.enicarthage.shelter.controller;

import tn.enicarthage.shelter.dto.AssistantChatRequest;
import tn.enicarthage.shelter.dto.AssistantChatResponse;
import tn.enicarthage.shelter.dto.AssistantStatusResponse;
import tn.enicarthage.shelter.service.AssistantService;

public class AssistantController {

    private final AssistantService assistantService;

    public AssistantController() {
        this.assistantService = new AssistantService();
    }

    public AssistantChatResponse discuter(AssistantChatRequest request) {
        return assistantService.discuter(request);
    }

    public AssistantStatusResponse statut() {
        return assistantService.statut();
    }
}
