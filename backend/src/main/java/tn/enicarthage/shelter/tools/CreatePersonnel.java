package tn.enicarthage.shelter.tools;

import java.io.BufferedReader;
import java.io.Console;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

import tn.enicarthage.shelter.config.DatabaseConnection;
import tn.enicarthage.shelter.dao.PersonnelDAO;
import tn.enicarthage.shelter.model.Personnel;
import tn.enicarthage.shelter.security.PasswordHasher;

/**
 * Safe CLI account provisioning. Passwords are hashed before insertion and are
 * never printed. The target database must be selected explicitly.
 */
public final class CreatePersonnel {

    private static final int MIN_PASSWORD_LENGTH = 12;

    private CreatePersonnel() {
    }

    public static void main(String[] args) throws IOException {
        if (!DatabaseConnection.isDatabaseNameExplicitlyConfigured()) {
            System.err.println("Refus : configurez explicitement SHELTER_DB_NAME "
                    + "(par exemple shelter_auth_test) avant de creer un compte.");
            return;
        }

        String database = DatabaseConnection.getDatabaseName();
        System.out.println("Base cible : " + database);

        Console console = System.console();
        String username;
        String email;
        char[] password;

        if (console != null) {
            username = console.readLine("Nom d'utilisateur : ");
            email = console.readLine("Email : ");
            password = console.readPassword("Mot de passe (minimum %d caracteres) : ",
                    MIN_PASSWORD_LENGTH);
            char[] confirmation = console.readPassword("Confirmer le mot de passe : ");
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
            username = argument(args, "--username");
            email = argument(args, "--email");
            boolean passwordStdin = Arrays.asList(args).contains("--password-stdin");
            if (username == null || email == null || !passwordStdin) {
                System.err.println("Mode non interactif : fournissez --username, --email "
                        + "et --password-stdin.");
                return;
            }
            BufferedReader reader = new BufferedReader(
                    new InputStreamReader(System.in, StandardCharsets.UTF_8));
            String line = reader.readLine();
            password = line == null ? null : line.toCharArray();
        }

        try {
            if (username == null || username.isBlank()) {
                System.err.println("Le nom d'utilisateur est obligatoire.");
                return;
            }
            if (email == null || email.isBlank() || !email.contains("@")) {
                System.err.println("L'email est invalide.");
                return;
            }
            if (password == null || password.length < MIN_PASSWORD_LENGTH) {
                System.err.println("Le mot de passe doit contenir au moins "
                        + MIN_PASSWORD_LENGTH + " caracteres.");
                return;
            }

            Personnel personnel = new Personnel();
            personnel.setUsername(username.trim());
            personnel.setEmail(email.trim());

            PasswordHasher.PasswordHash hash = PasswordHasher.hash(password);
            new PersonnelDAO().create(personnel, hash);

            System.out.println("Compte personnel cree (id=" + personnel.getId() + ").");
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
