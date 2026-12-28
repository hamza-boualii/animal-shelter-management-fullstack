package tn.enicarthage.shelter.dto.retrieval;

import java.util.Map;

/**
 * Narrow read-only animal aggregate returned to the AI service.
 * No animal descriptions, photos, or personnel identifiers are exposed.
 */
public record AnimalsSummaryResponse(
        int total,
        Map<String, Integer> byStatus
) {
}
