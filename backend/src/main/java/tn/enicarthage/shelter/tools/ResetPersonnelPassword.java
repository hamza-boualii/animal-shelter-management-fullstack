package tn.enicarthage.shelter.tools;

import java.io.BufferedReader;
import java.io.Console;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

import tn.enicarthage.shelter.config.DatabaseConnection;
import tn.enicarthage.shelter.security.PasswordPolicy;
import tn.enicarthage.shelter.service.PersonnelService;

/**
 * Operator-controlled credential recovery for an existing personnel account.
 * The account id is preserved, the new password is hashed before storage, all
 * active sessions are revoked in the same transaction, and no credential value
 * is printed.
 */
public final class ResetPersonnelPassword {

    private static final String USAGE = "Usage : --id <id> | --username <nom> | "
            + "--email <email>, puis --password-stdin en mode non interactif.";

    private ResetPersonnelPassword() {
    }

    interface ResetGateway {
        int resetPasswordById(int id, char[] password);

        int resetPasswordByUsername(String username, char[] password);

        int resetPasswordByEmail(String email, char[] password);
    }

    @FunctionalInterface
    interface ResetGatewayFactory {
        ResetGateway create();
    }

    public static void main(String[] args) throws IOException {
        int exitCode = run(args, System.console(), System.in, System.out, System.err,
                DatabaseConnection.isDatabaseNameExplicitlyConfigured(),
                ResetPersonnelPassword::newServiceGateway);
        if (exitCode != 0) {
            System.exit(exitCode);
        }
    }

    static int run(String[] args, Console console, InputStream input, PrintStream out,
            PrintStream err, boolean databaseExplicitlyConfigured,
            ResetGatewayFactory gatewayFactory) throws IOException {
        if (!databaseExplicitlyConfigured) {
            err.println("Refus : configurez explicitement SHELTER_DB_NAME "
                    + "(par exemple shelter_auth_test) avant de reinitialiser un compte.");
            return 1;
        }

        String idValue = argument(args, "--id");
        String username = argument(args, "--username");
        String email = argument(args, "--email");
        int selectorCount = (idValue == null ? 0 : 1) + (username == null ? 0 : 1)
                + (email == null ? 0 : 1);
        if (selectorCount != 1) {
            err.println("Selectionnez exactement un compte cible. " + USAGE);
            return 1;
        }

        Integer id = null;
        if (idValue != null) {
            try {
                id = Integer.valueOf(idValue.trim());
                if (id <= 0) {
                    throw new NumberFormatException();
                }
            } catch (NumberFormatException e) {
                err.println("Identifiant du personnel invalide.");
                return 1;
            }
        }
        if (username != null) {
            username = username.trim();
            if (username.isBlank()) {
                err.println("Le nom d'utilisateur est obligatoire.");
                return 1;
            }
        }
        if (email != null) {
            email = email.trim();
            if (email.isBlank() || !email.contains("@")) {
                err.println("L'email est invalide.");
                return 1;
            }
        }

        char[] password = null;
        try {
            if (console != null) {
                char[] confirmation = null;
                try {
                    password = console.readPassword(
                            "Nouveau mot de passe (minimum %d caracteres) : ",
                            PasswordPolicy.MIN_LENGTH);
                    if (password != null) {
                        confirmation = console.readPassword(
                                "Confirmer le nouveau mot de passe : ");
                    }
                    if (password == null || confirmation == null
                            || !Arrays.equals(password, confirmation)) {
                        err.println("Les mots de passe ne correspondent pas.");
                        return 1;
                    }
                } finally {
                    if (confirmation != null) {
                        Arrays.fill(confirmation, '\0');
                    }
                }
            } else {
                if (!Arrays.asList(args).contains("--password-stdin")) {
                    err.println("Mode non interactif : fournissez --password-stdin. " + USAGE);
                    return 1;
                }
                BufferedReader reader = new BufferedReader(
                        new InputStreamReader(input, StandardCharsets.UTF_8));
                String line = reader.readLine();
                password = line == null ? null : line.toCharArray();
            }

            if (!PasswordPolicy.isAcceptable(password)) {
                err.println("Le mot de passe doit contenir au moins "
                        + PasswordPolicy.MIN_LENGTH + " caracteres.");
                return 1;
            }

            try {
                ResetGateway gateway = gatewayFactory.create();
                int accountId;
                if (id != null) {
                    accountId = gateway.resetPasswordById(id, password);
                } else if (username != null) {
                    accountId = gateway.resetPasswordByUsername(username, password);
                } else {
                    accountId = gateway.resetPasswordByEmail(email, password);
                }
                out.println("Mot de passe reinitialise pour le compte personnel (id="
                        + accountId + "). Sessions actives revoquees.");
                return 0;
            } catch (IllegalArgumentException | IllegalStateException e) {
                String message = e.getMessage();
                err.println(message == null || message.isBlank()
                        ? "Reinitialisation du mot de passe impossible."
                        : message);
                return 1;
            } catch (RuntimeException e) {
                err.println("Reinitialisation du mot de passe impossible.");
                return 1;
            }
        } finally {
            if (password != null) {
                Arrays.fill(password, '\0');
            }
        }
    }

    private static ResetGateway newServiceGateway() {
        PersonnelService service = new PersonnelService();
        return new ResetGateway() {
            @Override
            public int resetPasswordById(int id, char[] password) {
                return service.resetPasswordById(id, password);
            }

            @Override
            public int resetPasswordByUsername(String username, char[] password) {
                return service.resetPasswordByUsername(username, password);
            }

            @Override
            public int resetPasswordByEmail(String email, char[] password) {
                return service.resetPasswordByEmail(email, password);
            }
        };
    }

    private static String argument(String[] args, String name) {
        for (int i = 0; i < args.length - 1; i++) {
            if (name.equals(args[i])) {
                return args[i + 1];
            }
        }
        return null;
    }
}
