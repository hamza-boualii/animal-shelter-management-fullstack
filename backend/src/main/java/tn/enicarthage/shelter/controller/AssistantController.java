package tn.enicarthage.shelter.controller;

import tn.enicarthage.shelter.dto.AssistantChatRequest;
import tn.enicarthage.shelter.dto.AssistantChatResponse;
import tn.enicarthage.shelter.dto.AssistantStatusResponse;
import tn.enicarthage.shelter.model.Personnel;
import tn.enicarthage.shelter.service.AssistantService;

public class AssistantController {

    private final AssistantService assistantService;

    public AssistantController() {
        this(new AssistantService());
    }

    AssistantController(AssistantService assistantService) {
        this.assistantService = assistantService;
    }

    public AssistantChatResponse discuter(AssistantChatRequest request, Personnel personnel) {
        return assistantService.discuter(request, personnel);
    }

    public AssistantStatusResponse statut() {
        return assistantService.statut();
    }
}
