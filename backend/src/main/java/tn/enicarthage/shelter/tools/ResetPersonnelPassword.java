package tn.enicarthage.shelter.tools;

import java.io.BufferedReader;
import java.io.Console;
import java.io.IOException;
import java.io.InputStreamReader;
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

    public static void main(String[] args) throws IOException {
        if (!DatabaseConnection.isDatabaseNameExplicitlyConfigured()) {
            System.err.println("Refus : configurez explicitement SHELTER_DB_NAME "
                    + "(par exemple shelter_auth_test) avant de reinitialiser un compte.");
            return;
        }

        String idValue = argument(args, "--id");
        String username = argument(args, "--username");
        String email = argument(args, "--email");
        int selectorCount = (idValue == null ? 0 : 1) + (username == null ? 0 : 1)
                + (email == null ? 0 : 1);
        if (selectorCount != 1) {
            System.err.println("Selectionnez exactement un compte cible. " + USAGE);
            return;
        }

        Integer id = null;
        if (idValue != null) {
            try {
                id = Integer.valueOf(idValue.trim());
                if (id <= 0) {
                    throw new NumberFormatException();
                }
            } catch (NumberFormatException e) {
                System.err.println("Identifiant du personnel invalide.");
                return;
            }
        }
        if (username != null) {
            username = username.trim();
            if (username.isBlank()) {
                System.err.println("Le nom d'utilisateur est obligatoire.");
                return;
            }
        }
        if (email != null) {
            email = email.trim();
            if (email.isBlank() || !email.contains("@")) {
                System.err.println("L'email est invalide.");
                return;
            }
        }

        Console console = System.console();
        char[] password;
        if (console != null) {
            password = console.readPassword("Nouveau mot de passe (minimum %d caracteres) : ",
                    PasswordPolicy.MIN_LENGTH);
            char[] confirmation = console.readPassword("Confirmer le nouveau mot de passe : ");
            if (password == null || confirmation == null
                    || !Arrays.equals(password, confirmation)) {
                if (confirmation != null) {
                    Arrays.fill(confirmation, '\0');
                }
                if (password != null) {
                    Arrays.fill(password, '\0');
                }
                System.err.println("Les mots de passe ne correspondent pas.");
                return;
            }
            Arrays.fill(confirmation, '\0');
        } else {
            if (!Arrays.asList(args).contains("--password-stdin")) {
                System.err.println("Mode non interactif : fournissez --password-stdin. " + USAGE);
                return;
            }
            BufferedReader reader = new BufferedReader(
                    new InputStreamReader(System.in, StandardCharsets.UTF_8));
            String line = reader.readLine();
            password = line == null ? null : line.toCharArray();
        }

        try {
            if (!PasswordPolicy.isAcceptable(password)) {
                System.err.println("Le mot de passe doit contenir au moins "
                        + PasswordPolicy.MIN_LENGTH + " caracteres.");
                return;
            }

            PersonnelService service = new PersonnelService();
            int accountId;
            if (id != null) {
                accountId = service.resetPasswordById(id, password);
            } else if (username != null) {
                accountId = service.resetPasswordByUsername(username, password);
            } else {
                accountId = service.resetPasswordByEmail(email, password);
            }
            System.out.println("Mot de passe reinitialise pour le compte personnel (id="
                    + accountId + "). Sessions actives revoquees.");
        } catch (IllegalArgumentException | IllegalStateException e) {
            String message = e.getMessage();
            System.err.println(message == null || message.isBlank()
                    ? "Reinitialisation du mot de passe impossible."
                    : message);
        } finally {
            if (password != null) {
                Arrays.fill(password, '\0');
            }
        }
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
