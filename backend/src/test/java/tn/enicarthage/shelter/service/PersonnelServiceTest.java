package tn.enicarthage.shelter.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

import tn.enicarthage.shelter.dao.PersonnelDAO;
import tn.enicarthage.shelter.dao.PersonnelSessionDAO;
import tn.enicarthage.shelter.model.Personnel;
import tn.enicarthage.shelter.model.PersonnelSession;
import tn.enicarthage.shelter.security.SessionTokens;

public class PersonnelServiceTest {

    @Test
    void validSessionReturnsTheServerSidePersonnel() {
        StubSessionDAO sessions = new StubSessionDAO();
        sessions.session = sessionFor(7);
        StubPersonnelDAO personnels = new StubPersonnelDAO(personnelWithId(7));
        PersonnelService service = new PersonnelService(personnels, sessions);

        Personnel personnel = service.validateSession("a-valid-session-token");

        assertEquals(7, personnel.getId());
        assertEquals(SessionTokens.hash("a-valid-session-token"), sessions.lastHash);
    }

    @Test
    void missingOrBlankSessionIsRejectedWithoutQueryingTheDatabase() {
        StubSessionDAO sessions = new StubSessionDAO();
        PersonnelService service = new PersonnelService(new StubPersonnelDAO(null), sessions);

        assertThrows(SecurityException.class, () -> service.validateSession(null));
        assertThrows(SecurityException.class, () -> service.validateSession(""));
        assertThrows(SecurityException.class, () -> service.validateSession("   "));

        assertEquals(0, sessions.calls);
    }

    @Test
    void expiredOrRevokedSessionIsRejected() {
        StubSessionDAO sessions = new StubSessionDAO();
        sessions.session = null;
        PersonnelService service = new PersonnelService(
                new StubPersonnelDAO(personnelWithId(7)), sessions);

        assertThrows(SecurityException.class, () -> service.validateSession("expired-or-revoked"));
    }

    @Test
    void sessionForMissingPersonnelIsRejected() {
        StubSessionDAO sessions = new StubSessionDAO();
        sessions.session = sessionFor(7);
        PersonnelService service = new PersonnelService(new StubPersonnelDAO(null), sessions);

        assertThrows(SecurityException.class, () -> service.validateSession("valid-token"));
    }

    @Test
    void rawSessionTokenIsNeverPassedToTheDao() {
        StubSessionDAO sessions = new StubSessionDAO();
        sessions.session = sessionFor(7);
        PersonnelService service = new PersonnelService(
                new StubPersonnelDAO(personnelWithId(7)), sessions);

        service.validateSession("raw-token-value");

        assertNotNull(sessions.lastHash);
        assertEquals(64, sessions.lastHash.length());
        assertTrue(sessions.lastHash.matches("[0-9a-f]{64}"));
        assertTrue(!sessions.lastHash.contains("raw-token-value"));
    }

    private static PersonnelSession sessionFor(int personnelId) {
        PersonnelSession session = new PersonnelSession();
        session.setPersonnelId(personnelId);
        return session;
    }

    private static Personnel personnelWithId(int id) {
        Personnel personnel = new Personnel();
        personnel.setId(id);
        return personnel;
    }

    private static final class StubSessionDAO extends PersonnelSessionDAO {
        private PersonnelSession session;
        private String lastHash;
        private int calls;

        @Override
        public PersonnelSession findValidByTokenHash(String tokenHash) {
            this.lastHash = tokenHash;
            this.calls++;
            return session;
        }
    }

    private static final class StubPersonnelDAO extends PersonnelDAO {
        private final Personnel personnel;

        private StubPersonnelDAO(Personnel personnel) {
            this.personnel = personnel;
        }

        @Override
        public Personnel findById(int id) {
            return personnel != null && personnel.getId() == id ? personnel : null;
        }
    }
}
