package tn.enicarthage.shelter.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.lang.reflect.Proxy;
import java.sql.Connection;
import java.sql.SQLException;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.Test;

import tn.enicarthage.shelter.dao.PersonnelDAO;
import tn.enicarthage.shelter.dao.PersonnelSessionDAO;
import tn.enicarthage.shelter.dto.LoginRequest;
import tn.enicarthage.shelter.dto.PersonnelLoginResponse;
import tn.enicarthage.shelter.model.Personnel;
import tn.enicarthage.shelter.model.PersonnelSession;
import tn.enicarthage.shelter.security.PasswordHasher;
import tn.enicarthage.shelter.security.PasswordPolicy;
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

    @Test
    void newPersonnelAccountAuthenticatesWithPbkdf2Hash() {
        char[] password = "CorrectHorseBatteryStaple".toCharArray();
        Personnel personnel = personnelWithId(12);
        personnel.setUsername("agent");
        applyHash(personnel, PasswordHasher.hash(password, PasswordHasher.MIN_ITERATIONS));
        StubPersonnelDAO personnels = new StubPersonnelDAO(personnel);
        personnels.byUsername = personnel;
        StubSessionDAO sessions = new StubSessionDAO();
        PersonnelService service = new PersonnelService(personnels, sessions,
                () -> new FakeConnection().proxy());

        PersonnelLoginResponse response = service.authenticate(login("agent", password));

        assertEquals(12, response.getId());
        assertEquals("PERSONNEL", response.getRole());
        assertNotNull(response.getToken());
        assertEquals(SessionTokens.hash(response.getToken()), sessions.lastCreatedHash);
    }

    @Test
    void invalidPasswordIsRejected() {
        Personnel personnel = personnelWithId(12);
        applyHash(personnel, PasswordHasher.hash(
                "CorrectHorseBatteryStaple".toCharArray(), PasswordHasher.MIN_ITERATIONS));
        StubPersonnelDAO personnels = new StubPersonnelDAO(personnel);
        personnels.byUsername = personnel;
        PersonnelService service = new PersonnelService(personnels, new StubSessionDAO(),
                () -> new FakeConnection().proxy());

        assertThrows(SecurityException.class,
                () -> service.authenticate(login("agent", "WrongPasswordValue".toCharArray())));
    }

    @Test
    void legacyOrPartiallyMigratedAccountWithoutHashIsRejectedWithoutPlaintextFallback() {
        Personnel legacy = personnelWithId(12);
        legacy.setUsername("agent");
        legacy.setMotDePasseAlgo(null);
        legacy.setMotDePasseIterations(0);
        legacy.setMotDePasseSalt(null);
        legacy.setMotDePasseHash(null);
        StubPersonnelDAO personnels = new StubPersonnelDAO(legacy);
        personnels.byUsername = legacy;
        PersonnelService service = new PersonnelService(personnels, new StubSessionDAO(),
                () -> new FakeConnection().proxy());

        assertThrows(SecurityException.class,
                () -> service.authenticate(login("agent", "PlaintextLegacy".toCharArray())));
    }

    @Test
    void malformedOrWeakStoredCredentialsAreRejectedAsAuthenticationFailure() {
        char[] password = "CorrectHorseBatteryStaple".toCharArray();
        Personnel personnel = personnelWithId(12);
        personnel.setUsername("agent");
        StubPersonnelDAO personnels = new StubPersonnelDAO(personnel);
        personnels.byUsername = personnel;
        PersonnelService service = new PersonnelService(personnels, new StubSessionDAO(),
                () -> new FakeConnection().proxy());

        applyHash(personnel, PasswordHasher.hash(password, PasswordHasher.MIN_ITERATIONS));
        personnel.setMotDePasseIterations(PasswordHasher.MIN_ITERATIONS - 1);
        assertThrows(SecurityException.class,
                () -> service.authenticate(login("agent", password)));

        applyHash(personnel, PasswordHasher.hash(password, PasswordHasher.MIN_ITERATIONS));
        personnel.setMotDePasseSalt(new byte[0]);
        assertThrows(SecurityException.class,
                () -> service.authenticate(login("agent", password)));

        applyHash(personnel, PasswordHasher.hash(password, PasswordHasher.MIN_ITERATIONS));
        personnel.setMotDePasseHash(new byte[0]);
        assertThrows(SecurityException.class,
                () -> service.authenticate(login("agent", password)));
    }

    @Test
    void passwordResetPreservesIdUpdatesHashAndRevokesExistingSessions() {
        char[] oldPassword = "OldPasswordValue123".toCharArray();
        char[] newPassword = "NewPasswordValue456".toCharArray();
        Personnel account = personnelWithId(7);
        account.setUsername("agent");
        applyHash(account, PasswordHasher.hash(oldPassword, PasswordHasher.MIN_ITERATIONS));
        byte[] oldSalt = account.getMotDePasseSalt().clone();

        StubPersonnelDAO personnels = new StubPersonnelDAO(account);
        personnels.byUsername = account;
        personnels.byUsernameForUpdate = account;
        StubSessionDAO sessions = new StubSessionDAO();
        sessions.session = sessionFor(7);
        FakeConnection connection = new FakeConnection();
        PersonnelService service = new PersonnelService(personnels, sessions,
                () -> connection.proxy());

        int resetId = service.resetPasswordByUsername("agent", newPassword);

        assertEquals(7, resetId);
        assertNotNull(account.getMotDePasseHash());
        assertFalse(java.util.Arrays.equals(oldSalt, account.getMotDePasseSalt()));
        assertEquals(PasswordHasher.ALGORITHM, account.getMotDePasseAlgo());
        assertTrue(PasswordHasher.verify(newPassword, account.getMotDePasseAlgo(),
                account.getMotDePasseIterations(), account.getMotDePasseSalt(),
                account.getMotDePasseHash()));
        assertFalse(PasswordHasher.verify(oldPassword, account.getMotDePasseAlgo(),
                account.getMotDePasseIterations(), account.getMotDePasseSalt(),
                account.getMotDePasseHash()));
        assertTrue(sessions.revokedAll);
        assertEquals(7, sessions.revokedPersonnelId);
        assertTrue(connection.committed);
        assertFalse(connection.rolledBack);
        assertTrue(connection.closed);
        assertThrows(SecurityException.class, () -> service.validateSession("old-session-token"));

        assertNotNull(service.authenticate(login("agent", newPassword)).getToken());
        assertThrows(SecurityException.class, () -> service.authenticate(login("agent", oldPassword)));
    }

    @Test
    void passwordResetRejectsTooShortPasswordBeforeOpeningTransaction() {
        StubPersonnelDAO personnels = new StubPersonnelDAO(personnelWithId(7));
        StubSessionDAO sessions = new StubSessionDAO();
        AtomicInteger connections = new AtomicInteger();
        PersonnelService service = new PersonnelService(personnels, sessions, () -> {
            connections.incrementAndGet();
            return new FakeConnection().proxy();
        });

        assertThrows(IllegalArgumentException.class,
                () -> service.resetPasswordById(7, "short".toCharArray()));

        assertEquals(0, connections.get());
        assertFalse(personnels.updateCalled);
        assertFalse(sessions.revokedAll);
    }

    @Test
    void passwordResetRollsBackWhenSessionRevocationFails() {
        Personnel account = personnelWithId(7);
        account.setUsername("agent");
        StubPersonnelDAO personnels = new StubPersonnelDAO(account);
        personnels.byUsernameForUpdate = account;
        StubSessionDAO sessions = new StubSessionDAO();
        sessions.revokeFailure = new RuntimeException("database failure");
        FakeConnection connection = new FakeConnection();
        PersonnelService service = new PersonnelService(personnels, sessions,
                () -> connection.proxy());

        assertThrows(IllegalStateException.class,
                () -> service.resetPasswordByUsername("agent",
                        "NewPasswordValue456".toCharArray()));

        assertTrue(connection.rolledBack);
        assertFalse(connection.committed);
        assertTrue(connection.closed);
    }

    @Test
    void passwordResetFailsSafelyForUnknownAccount() {
        StubPersonnelDAO personnels = new StubPersonnelDAO(null);
        personnels.byEmailForUpdate = null;
        FakeConnection connection = new FakeConnection();
        PersonnelService service = new PersonnelService(personnels, new StubSessionDAO(),
                () -> connection.proxy());

        assertThrows(IllegalArgumentException.class,
                () -> service.resetPasswordByEmail("missing@shelter.tn",
                        "NewPasswordValue456".toCharArray()));

        assertTrue(connection.rolledBack);
        assertFalse(connection.committed);
    }

    @Test
    void sharedPasswordPolicyRequiresAtLeastTwelveCharacters() {
        assertEquals(12, PasswordPolicy.MIN_LENGTH);
        assertFalse(PasswordPolicy.isAcceptable("elevenchars".toCharArray()));
        assertTrue(PasswordPolicy.isAcceptable("twelve-chars".toCharArray()));
    }

    private static LoginRequest login(String identifier, char[] password) {
        LoginRequest request = new LoginRequest();
        request.setIdentifiant(identifier);
        request.setMotDePasse(new String(password));
        return request;
    }

    private static void applyHash(Personnel personnel, PasswordHasher.PasswordHash hash) {
        personnel.setMotDePasseAlgo(hash.algorithm());
        personnel.setMotDePasseIterations(hash.iterations());
        personnel.setMotDePasseSalt(hash.salt());
        personnel.setMotDePasseHash(hash.hash());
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
        private String lastCreatedHash;
        private int calls;
        private boolean revokedAll;
        private int revokedPersonnelId;
        private RuntimeException revokeFailure;

        @Override
        public void create(int personnelId, String tokenHash) {
            this.lastCreatedHash = tokenHash;
        }

        @Override
        public void create(Connection connection, int personnelId, String tokenHash) {
            this.lastCreatedHash = tokenHash;
        }

        @Override
        public PersonnelSession findValidByTokenHash(String tokenHash) {
            this.lastHash = tokenHash;
            this.calls++;
            return revokedAll ? null : session;
        }

        @Override
        public int revokeAllForPersonnel(Connection connection, int personnelId)
                throws SQLException {
            if (revokeFailure != null) {
                throw revokeFailure;
            }
            revokedAll = true;
            revokedPersonnelId = personnelId;
            return 1;
        }

        @Override
        public int deleteExpiredOrRevoked() {
            return 0;
        }

        @Override
        public int deleteExpiredOrRevoked(Connection connection) {
            return 0;
        }
    }

    private static final class StubPersonnelDAO extends PersonnelDAO {
        private Personnel byId;
        private Personnel byUsername;
        private Personnel byUsernameForUpdate;
        private Personnel byEmailForUpdate;
        private boolean updateCalled;

        private StubPersonnelDAO(Personnel personnel) {
            this.byId = personnel;
        }

        @Override
        public Personnel findById(int id) {
            return byId != null && byId.getId() == id ? byId : null;
        }

        @Override
        public Personnel findByUsername(String username) {
            return byUsername;
        }

        @Override
        public Personnel findByLoginForUpdate(Connection connection, String identifier) {
            return byUsername;
        }

        @Override
        public Personnel findByIdForUpdate(Connection connection, int id) {
            return byId != null && byId.getId() == id ? byId : null;
        }

        @Override
        public Personnel findByUsernameForUpdate(Connection connection, String username) {
            return byUsernameForUpdate;
        }

        @Override
        public Personnel findByEmailForUpdate(Connection connection, String email) {
            return byEmailForUpdate;
        }

        @Override
        public void updatePasswordHash(Connection connection, int personnelId,
                PasswordHasher.PasswordHash passwordHash) {
            updateCalled = true;
            Personnel target = byId != null && byId.getId() == personnelId
                    ? byId : byUsernameForUpdate;
            if (target != null) {
                applyHash(target, passwordHash);
            }
        }
    }

    private static final class FakeConnection {
        private boolean autoCommit = true;
        private boolean committed;
        private boolean rolledBack;
        private boolean closed;

        private Connection proxy() {
            return (Connection) Proxy.newProxyInstance(
                    Connection.class.getClassLoader(),
                    new Class<?>[] {Connection.class},
                    (proxy, method, args) -> switch (method.getName()) {
                        case "getAutoCommit" -> autoCommit;
                        case "setAutoCommit" -> {
                            autoCommit = (Boolean) args[0];
                            yield null;
                        }
                        case "commit" -> {
                            committed = true;
                            yield null;
                        }
                        case "rollback" -> {
                            rolledBack = true;
                            yield null;
                        }
                        case "close" -> {
                            closed = true;
                            yield null;
                        }
                        case "isClosed" -> closed;
                        case "toString" -> "FakeConnection";
                        case "hashCode" -> System.identityHashCode(proxy);
                        case "equals" -> proxy == args[0];
                        default -> throw new UnsupportedOperationException(method.getName());
                    });
        }
    }
}
