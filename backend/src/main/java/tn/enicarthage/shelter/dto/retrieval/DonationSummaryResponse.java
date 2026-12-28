package tn.enicarthage.shelter.dto.retrieval;

import java.math.BigDecimal;

/**
 * Aggregate donation information only. Donor names, phone numbers, and
 * individual donation descriptions are excluded.
 */
public record DonationSummaryResponse(
        int totalDonations,
        int moneyDonations,
        int inKindDonations,
        BigDecimal totalMoneyAmount
) {
}
