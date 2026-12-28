package tn.enicarthage.shelter.dto.retrieval;

import java.util.List;

/**
 * Aggregate medical information plus a limited, truncated case view.
 * Clinical descriptions, document URLs, and personnel identifiers are excluded.
 */
public record MedicalSummaryResponse(
        int totalCases,
        int withActiveTreatment,
        int withAllergies,
        int sterilised,
        List<MedicalCaseItem> items
) {

    public record MedicalCaseItem(
            int animalId,
            String animalName,
            String treatments,
            String allergies,
            Boolean sterilised
    ) {
    }
}
