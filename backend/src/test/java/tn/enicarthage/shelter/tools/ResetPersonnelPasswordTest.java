package tn.enicarthage.shelter.tools;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.Test;

public class ResetPersonnelPasswordTest {

    private static final String PASSWORD = "CorrectHorseBatteryStaple";

    @Test
    void missingExplicitDatabaseConfigurationFailsBeforeCreatingService() throws IOException {
        AtomicInteger factories = new AtomicInteger();
        Execution result = execute(new String[] {"--id", "7"}, "", false, () -> {
            factories.incrementAndGet();
            return new TestGateway();
        });

        assertNotEquals(0, result.exitCode());
        assertTrue(result.error().contains("SHELTER_DB_NAME"));
        assertEquals(0, factories.get());
        assertFalse(result.output().contains("reinitialise"));
    }

    @Test
    void invalidSelectorsAndArgumentsReturnNonZero() throws IOException {
        assertFailure(new String[] {"--username", "agent", "--email", "agent@shelter.tn",
                "--password-stdin"}, PASSWORD + "\n");
        assertFailure(new String[] {"--id", "0", "--password-stdin"}, PASSWORD + "\n");
        assertFailure(new String[] {"--id", "abc", "--password-stdin"}, PASSWORD + "\n");
        assertFailure(new String[] {"--username", "   ", "--password-stdin"}, PASSWORD + "\n");
        assertFailure(new String[] {"--email", "not-an-email", "--password-stdin"},
                PASSWORD + "\n");
        assertFailure(new String[] {"--password-stdin"}, PASSWORD + "\n");
    }

    @Test
    void passwordStdinModeReturnsZeroOnSuccess() throws IOException {
        Execution result = execute(new String[] {"--id", "7", "--password-stdin"},
                PASSWORD + "\n", true, () -> new TestGateway());

        assertEquals(0, result.exitCode());
        assertTrue(result.output().contains("id=7"));
    }

    @Test
    void missingPasswordStdinFlagOrEndOfInputFails() throws IOException {
        Execution noFlag = execute(new String[] {"--id", "7"}, PASSWORD + "\n", true,
                () -> new TestGateway());
        assertEquals(1, noFlag.exitCode());
        assertTrue(noFlag.error().contains("--password-stdin"));

        Execution emptyInput = execute(new String[] {"--id", "7", "--password-stdin"}, "",
                true, () -> new TestGateway());
        assertEquals(1, emptyInput.exitCode());
        assertTrue(emptyInput.error().contains("au moins 12"));
    }

    @Test
    void passwordPolicyFailureReturnsNonZeroWithoutOpeningService() throws IOException {
        AtomicInteger factories = new AtomicInteger();
        Execution result = execute(new String[] {"--id", "7", "--password-stdin"},
                "short\n", true, () -> {
                    factories.incrementAndGet();
                    return new TestGateway();
                });

        assertEquals(1, result.exitCode());
        assertEquals(0, factories.get());
        assertTrue(result.error().contains("au moins 12"));
    }

    @Test
    void successfulResetReturnsZeroAndClearsPasswordBuffer() throws IOException {
        TestGateway gateway = new TestGateway();
        Execution result = execute(new String[] {"--username", "agent", "--password-stdin"},
                PASSWORD + "\n", true, () -> gateway);

        assertEquals(0, result.exitCode());
        assertEquals(7, gateway.accountId);
        assertArrayEquals(new char[PASSWORD.length()], gateway.receivedPassword.get());
        assertTrue(result.output().contains("id=7"));
        assertFalse(result.output().contains(PASSWORD));
        assertFalse(result.error().contains(PASSWORD));
    }

    @Test
    void missingAccountReturnsNonZeroAndClearsPasswordBuffer() throws IOException {
        TestGateway gateway = new TestGateway();
        gateway.failure = new IllegalArgumentException("Compte personnel introuvable.");
        Execution result = execute(new String[] {"--email", "missing@shelter.tn",
                "--password-stdin"}, PASSWORD + "\n", true, () -> gateway);

        assertEquals(1, result.exitCode());
        assertArrayEquals(new char[PASSWORD.length()], gateway.receivedPassword.get());
        assertTrue(result.error().contains("Compte personnel introuvable"));
        assertFalse(result.error().contains(PASSWORD));
    }

    @Test
    void databaseErrorReturnsNonZeroAndClearsPasswordBuffer() throws IOException {
        TestGateway gateway = new TestGateway();
        gateway.failure = new IllegalStateException(
                "Reinitialisation du mot de passe personnel temporairement indisponible.");
        Execution result = execute(new String[] {"--id", "7", "--password-stdin"},
                PASSWORD + "\n", true, () -> gateway);

        assertEquals(1, result.exitCode());
        assertArrayEquals(new char[PASSWORD.length()], gateway.receivedPassword.get());
        assertTrue(result.error().contains("temporairement indisponible"));
    }

    @Test
    void unexpectedRuntimeFailureReturnsNonZeroWithGenericMessage() throws IOException {
        TestGateway unexpected = new TestGateway();
        unexpected.failure = new NullPointerException("internal detail");
        Execution generic = execute(new String[] {"--id", "7", "--password-stdin"},
                PASSWORD + "\n", true, () -> unexpected);

        assertEquals(1, generic.exitCode());
        assertTrue(generic.error().contains("impossible"));
        assertFalse(generic.error().contains("internal detail"));
        assertArrayEquals(new char[PASSWORD.length()], unexpected.receivedPassword.get());
    }

    private static void assertFailure(String[] args, String stdin) throws IOException {
        AtomicInteger factories = new AtomicInteger();
        Execution result = execute(args, stdin, true, () -> {
            factories.incrementAndGet();
            return new TestGateway();
        });
        assertEquals(1, result.exitCode());
        assertEquals(0, factories.get());
    }

    private static Execution execute(String[] args, String stdin, boolean configured,
            ResetPersonnelPassword.ResetGatewayFactory factory) throws IOException {
        ByteArrayInputStream input = new ByteArrayInputStream(stdin.getBytes(StandardCharsets.UTF_8));
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        ByteArrayOutputStream error = new ByteArrayOutputStream();
        int exitCode;
        try (PrintStream out = new PrintStream(output, true, StandardCharsets.UTF_8);
             PrintStream err = new PrintStream(error, true, StandardCharsets.UTF_8)) {
            exitCode = ResetPersonnelPassword.run(args, null, input, out, err, configured, factory);
        }
        return new Execution(exitCode, output.toString(StandardCharsets.UTF_8),
                error.toString(StandardCharsets.UTF_8));
    }

    private record Execution(int exitCode, String output, String error) {
    }

    private static final class TestGateway implements ResetPersonnelPassword.ResetGateway {
        private final AtomicReference<char[]> receivedPassword = new AtomicReference<>();
        private RuntimeException failure;
        private Integer accountId;

        @Override
        public int resetPasswordById(int id, char[] password) {
            return reset(password);
        }

        @Override
        public int resetPasswordByUsername(String username, char[] password) {
            return reset(password);
        }

        @Override
        public int resetPasswordByEmail(String email, char[] password) {
            return reset(password);
        }

        private int reset(char[] password) {
            receivedPassword.set(password);
            if (failure != null) {
                throw failure;
            }
            accountId = 7;
            return accountId;
        }
    }
}
