package tn.enicarthage.shelter.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.lang.reflect.Proxy;
import java.sql.Connection;
import java.sql.SQLException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import java.util.concurrent.locks.ReentrantLock;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import tn.enicarthage.shelter.dao.PersonnelDAO;
import tn.enicarthage.shelter.dao.PersonnelSessionDAO;
import tn.enicarthage.shelter.dto.LoginRequest;
import tn.enicarthage.shelter.dto.PersonnelLoginResponse;
import tn.enicarthage.shelter.model.Personnel;
import tn.enicarthage.shelter.model.PersonnelSession;
import tn.enicarthage.shelter.security.PasswordHasher;

@Timeout(20)
public class PersonnelAuthConcurrencyTest {

    private static final String OLD_PASSWORD = "OldPasswordValue123";
    private static final String NEW_PASSWORD = "NewPasswordValue456";

    @Test
    void resetAfterInFlightOldPasswordLoginRevokesTheIssuedSession() throws Exception {
        Fixture fixture = new Fixture();
        fixture.loginGate = new Gate();
        PersonnelService service = fixture.service();
        ExecutorService executor = Executors.newFixedThreadPool(2);

        try {
            fixture.account.setPassword(PasswordHasher.hash(
                    OLD_PASSWORD.toCharArray(), PasswordHasher.MIN_ITERATIONS));
            Future<PersonnelLoginResponse> loginFuture = executor.submit(
                    () -> service.authenticate(login(OLD_PASSWORD)));
            assertTrue(fixture.loginGate.entered.await(5, TimeUnit.SECONDS),
                    "The login must acquire the credential row lock before verifying.");

            AtomicReference<Thread> resetThread = new AtomicReference<>();
            Future<Integer> resetFuture = executor.submit(() -> {
                resetThread.set(Thread.currentThread());
                return service.resetPasswordByUsername("agent", NEW_PASSWORD.toCharArray());
            });
            waitUntilQueued(fixture.account.lock, resetThread, resetFuture);

            fixture.loginGate.resume.countDown();

            PersonnelLoginResponse login = loginFuture.get(5, TimeUnit.SECONDS);
            assertEquals(7, resetFuture.get(5, TimeUnit.SECONDS));
            assertNotNull(login.getToken());
            assertThrows(SecurityException.class,
                    () -> service.validateSession(login.getToken()),
                    "A session issued before the reset must be revoked by the reset.");
            assertEquals(0, fixture.validSessionCount());
        } finally {
            executor.shutdownNow();
        }
    }

    @Test
    void resetBeforeLoginPreventsOldPasswordFromCreatingAnySession() throws Exception {
        Fixture fixture = new Fixture();
        fixture.resetGate = new Gate();
        PersonnelService service = fixture.service();
        ExecutorService executor = Executors.newFixedThreadPool(2);

        try {
            fixture.account.setPassword(PasswordHasher.hash(
                    OLD_PASSWORD.toCharArray(), PasswordHasher.MIN_ITERATIONS));
            AtomicReference<Thread> authThread = new AtomicReference<>();
            Future<Integer> resetFuture = executor.submit(
                    () -> service.resetPasswordByUsername("agent", NEW_PASSWORD.toCharArray()));
            assertTrue(fixture.resetGate.entered.await(5, TimeUnit.SECONDS),
                    "The reset must acquire the credential row lock.");

            Future<PersonnelLoginResponse> loginFuture = executor.submit(() -> {
                authThread.set(Thread.currentThread());
                return service.authenticate(login(OLD_PASSWORD));
            });
            waitUntilQueued(fixture.account.lock, authThread, loginFuture);

            fixture.resetGate.resume.countDown();

            assertEquals(7, resetFuture.get(5, TimeUnit.SECONDS));
            ExecutionException failure = assertThrows(ExecutionException.class,
                    () -> loginFuture.get(5, TimeUnit.SECONDS));
            assertTrue(failure.getCause() instanceof SecurityException);
            assertEquals(0, fixture.validSessionCount());

            PersonnelLoginResponse newLogin = service.authenticate(login(NEW_PASSWORD));
            assertEquals(7, service.validateSession(newLogin.getToken()).getId());
        } finally {
            executor.shutdownNow();
        }
    }

    private static LoginRequest login(String password) {
        LoginRequest request = new LoginRequest();
        request.setIdentifiant("agent");
        request.setMotDePasse(password);
        return request;
    }

    private static void waitUntilQueued(ReentrantLock lock, AtomicReference<Thread> thread,
            Future<?> future) throws InterruptedException {
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(5);
        while (System.nanoTime() < deadline) {
            Thread value = thread.get();
            if (value != null && lock.hasQueuedThread(value)) {
                return;
            }
            if (future.isDone()) {
                throw new AssertionError("Operation finished before blocking on the row lock.");
            }
            Thread.sleep(5);
        }
        throw new AssertionError("Operation did not block on the credential row lock.");
    }

    private static final class Gate {
        private final CountDownLatch entered = new CountDownLatch(1);
        private final CountDownLatch resume = new CountDownLatch(1);

        private void pause() {
            entered.countDown();
            try {
                if (!resume.await(5, TimeUnit.SECONDS)) {
                    throw new AssertionError("Timed out waiting to resume the transaction.");
                }
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new AssertionError(e);
            }
        }
    }

    private static final class Account {
        private final int id = 7;
        private final String username = "agent";
        private final String email = "agent@shelter.tn";
        private final ReentrantLock lock = new ReentrantLock();
        private String algorithm;
        private int iterations;
        private byte[] salt;
        private byte[] hash;

        private void setPassword(PasswordHasher.PasswordHash passwordHash) {
            algorithm = passwordHash.algorithm();
            iterations = passwordHash.iterations();
            salt = passwordHash.salt().clone();
            hash = passwordHash.hash().clone();
        }

        private Personnel snapshot() {
            Personnel personnel = new Personnel();
            personnel.setId(id);
            personnel.setUsername(username);
            personnel.setEmail(email);
            personnel.setMotDePasseAlgo(algorithm);
            personnel.setMotDePasseIterations(iterations);
            personnel.setMotDePasseSalt(salt == null ? null : salt.clone());
            personnel.setMotDePasseHash(hash == null ? null : hash.clone());
            return personnel;
        }
    }

    private static final class SessionState {
        private final int personnelId;
        private boolean revoked;

        private SessionState(int personnelId) {
            this.personnelId = personnelId;
        }
    }

    private static final class Transaction {
        private final Connection connection;
        private boolean autoCommit = true;
        private boolean holdsRowLock;
        private boolean closed;

        private Transaction(Connection connection) {
            this.connection = connection;
        }
    }

    private static final class Fixture {
        private final Account account = new Account();
        private final Map<Connection, Transaction> transactions = new ConcurrentHashMap<>();
        private final Map<String, SessionState> sessions = new ConcurrentHashMap<>();
        private Gate loginGate;
        private Gate resetGate;

        private PersonnelService service() {
            return new PersonnelService(new StorePersonnelDAO(), new StoreSessionDAO(),
                    this::openConnection);
        }

        private Connection openConnection() {
            Transaction[] holder = new Transaction[1];
            Connection proxy = (Connection) Proxy.newProxyInstance(
                    Connection.class.getClassLoader(),
                    new Class<?>[] {Connection.class},
                    (connection, method, args) -> {
                        Transaction tx = holder[0];
                        return switch (method.getName()) {
                            case "getAutoCommit" -> tx.autoCommit;
                            case "setAutoCommit" -> {
                                tx.autoCommit = (Boolean) args[0];
                                yield null;
                            }
                            case "commit" -> {
                                release(tx);
                                yield null;
                            }
                            case "rollback" -> {
                                release(tx);
                                yield null;
                            }
                            case "close" -> {
                                release(tx);
                                tx.closed = true;
                                yield null;
                            }
                            case "isClosed" -> tx.closed;
                            case "toString" -> "FakeConnection";
                            case "hashCode" -> System.identityHashCode(connection);
                            case "equals" -> connection == args[0];
                            default -> throw new UnsupportedOperationException(method.getName());
                        };
                    });
            holder[0] = new Transaction(proxy);
            transactions.put(proxy, holder[0]);
            return proxy;
        }

        private Transaction transaction(Connection connection) throws SQLException {
            Transaction tx = transactions.get(connection);
            if (tx == null) {
                throw new SQLException("Connexion inconnue.");
            }
            return tx;
        }

        private void lockAccount(Connection connection) throws SQLException {
            Transaction tx = transaction(connection);
            if (!tx.holdsRowLock) {
                account.lock.lock();
                tx.holdsRowLock = true;
            }
        }

        private void requireLock(Connection connection, int personnelId) throws SQLException {
            Transaction tx = transaction(connection);
            if (!tx.holdsRowLock || personnelId != account.id) {
                throw new SQLException("Credential row is not locked by this transaction.");
            }
        }

        private void release(Transaction tx) {
            if (tx.holdsRowLock) {
                tx.holdsRowLock = false;
                account.lock.unlock();
            }
        }

        private int validSessionCount() {
            return (int) sessions.values().stream().filter(session -> !session.revoked).count();
        }

        private final class StorePersonnelDAO extends PersonnelDAO {
            @Override
            public Personnel findByLoginForUpdate(Connection connection, String identifier)
                    throws SQLException {
                if (!account.username.equals(identifier) && !account.email.equals(identifier)) {
                    lockAccount(connection);
                    return null;
                }
                lockAccount(connection);
                if (loginGate != null) {
                    loginGate.pause();
                }
                return account.snapshot();
            }

            @Override
            public Personnel findByUsernameForUpdate(Connection connection, String username)
                    throws SQLException {
                lockAccount(connection);
                if (!account.username.equals(username)) {
                    return null;
                }
                if (resetGate != null) {
                    resetGate.pause();
                }
                return account.snapshot();
            }

            @Override
            public Personnel findByIdForUpdate(Connection connection, int id)
                    throws SQLException {
                lockAccount(connection);
                if (account.id != id) {
                    return null;
                }
                if (resetGate != null) {
                    resetGate.pause();
                }
                return account.snapshot();
            }

            @Override
            public void updatePasswordHash(Connection connection, int personnelId,
                    PasswordHasher.PasswordHash passwordHash) throws SQLException {
                requireLock(connection, personnelId);
                account.setPassword(passwordHash);
            }

            @Override
            public Personnel findById(int id) {
                return account.id == id ? account.snapshot() : null;
            }
        }

        private final class StoreSessionDAO extends PersonnelSessionDAO {
            @Override
            public void create(Connection connection, int personnelId, String tokenHash)
                    throws SQLException {
                requireLock(connection, personnelId);
                sessions.put(tokenHash, new SessionState(personnelId));
            }

            @Override
            public void create(int personnelId, String tokenHash) {
                throw new UnsupportedOperationException("Connection requise.");
            }

            @Override
            public PersonnelSession findValidByTokenHash(String tokenHash) {
                SessionState state = sessions.get(tokenHash);
                if (state == null || state.revoked) {
                    return null;
                }
                PersonnelSession session = new PersonnelSession();
                session.setPersonnelId(state.personnelId);
                return session;
            }

            @Override
            public int revokeAllForPersonnel(Connection connection, int personnelId)
                    throws SQLException {
                requireLock(connection, personnelId);
                int revoked = 0;
                for (SessionState state : sessions.values()) {
                    if (state.personnelId == personnelId && !state.revoked) {
                        state.revoked = true;
                        revoked++;
                    }
                }
                return revoked;
            }

            @Override
            public int deleteExpiredOrRevoked(Connection connection) throws SQLException {
                requireLock(connection, account.id);
                int removed = 0;
                var iterator = sessions.entrySet().iterator();
                while (iterator.hasNext()) {
                    Map.Entry<String, SessionState> entry = iterator.next();
                    if (entry.getValue().revoked) {
                        iterator.remove();
                        removed++;
                    }
                }
                return removed;
            }

            @Override
            public int deleteExpiredOrRevoked() {
                throw new UnsupportedOperationException("Connection requise.");
            }
        }
    }
}
