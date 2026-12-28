package tn.enicarthage.shelter.dto.retrieval;

import java.time.LocalDate;
import java.util.List;

/**
 * Limited pending-adoption view. Adopter names, e-mails, and phone numbers are
 * deliberately absent.
 */
public record PendingAdoptionsResponse(
        int pendingCount,
        int returnedCount,
        List<PendingAdoptionItem> items
) {

    public record PendingAdoptionItem(
            int id,
            int animalId,
            String animalName,
            String animalSpecies,
            LocalDate requestDate
    ) {
    }
}
