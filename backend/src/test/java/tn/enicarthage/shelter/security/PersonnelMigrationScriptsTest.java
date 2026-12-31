package tn.enicarthage.shelter.security;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

import org.junit.jupiter.api.Test;

public class PersonnelMigrationScriptsTest {

    private static final Path MIGRATIONS = repositoryRoot().resolve("database").resolve("migrations");

    @Test
    void additiveMigrationIsRepeatableAndNeverDropsExistingColumns() throws IOException {
        String sql = read("2026_12_31_personnel_auth_01_add_pbkdf2_columns.sql");

        assertTrue(sql.contains("ADD COLUMN mot_de_passe_algo"));
        assertTrue(sql.contains("ADD COLUMN mot_de_passe_iterations"));
        assertTrue(sql.contains("ADD COLUMN mot_de_passe_salt"));
        assertTrue(sql.contains("ADD COLUMN mot_de_passe_hash"));
        assertTrue(sql.contains("IF NOT EXISTS"));
        assertTrue(sql.contains("CREATE TABLE IF NOT EXISTS personnel_session"));
        assertFalse(sql.toUpperCase().contains("DROP COLUMN"));
        assertFalse(sql.toUpperCase().contains("DROP TABLE"));
        assertFalse(sql.toUpperCase().contains("DELETE FROM"));
    }

    @Test
    void verificationScriptOnlyReportsAggregateReadiness() throws IOException {
        String sql = read("2026_12_31_personnel_auth_02_verify_credentials.sql");

        assertTrue(sql.contains("accounts_requiring_reset"));
        assertTrue(sql.contains("ready_pbkdf2_accounts"));
        assertTrue(sql.contains("COUNT(*)"));
        assertFalse(sql.contains("SELECT *"));
        assertFalse(sql.contains("password_hash,"));
    }

    @Test
    void legacyColumnDropIsGatedAndOrderedAfterCredentialVerification() throws IOException {
        String sql = read("2026_12_31_personnel_auth_03_drop_legacy_password.sql");

        assertTrue(sql.contains("SET @backup_verified = 0"));
        assertTrue(sql.contains("SET @confirm_drop_legacy_password = 0"));
        int backupGuard = sql.indexOf("IF @backup_verified <> 1");
        int incompleteCheck = sql.indexOf("IF incomplete_accounts > 0");
        int dropColumn = sql.indexOf("DROP COLUMN mot_de_passe");

        assertTrue(backupGuard >= 0);
        assertTrue(incompleteCheck > backupGuard);
        assertTrue(dropColumn > incompleteCheck);
        assertTrue(sql.contains("SIGNAL SQLSTATE '45000'"));
        assertTrue(Files.isRegularFile(MIGRATIONS.resolve("README_personnel_auth.md")));
    }

    private static String read(String filename) throws IOException {
        return Files.readString(MIGRATIONS.resolve(filename), StandardCharsets.UTF_8);
    }

    private static Path repositoryRoot() {
        for (Path path = Path.of("").toAbsolutePath(); path != null; path = path.getParent()) {
            if (Files.isRegularFile(path.resolve("start-rafiq.bat"))) {
                return path;
            }
        }
        throw new IllegalStateException("Repository root introuvable.");
    }
}
