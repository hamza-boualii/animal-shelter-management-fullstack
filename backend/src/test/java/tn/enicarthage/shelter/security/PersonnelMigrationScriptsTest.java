package tn.enicarthage.shelter.security;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import org.junit.jupiter.api.Test;

public class PersonnelMigrationScriptsTest {

    private static final Path MIGRATIONS = repositoryRoot().resolve("database").resolve("migrations");
    private static final List<String> SCRIPTS = List.of(
            "2026_12_31_personnel_auth_00_inspect.sql",
            "2026_12_31_personnel_auth_01_add_pbkdf2_columns.sql",
            "2026_12_31_personnel_auth_02_verify_credentials.sql",
            "2026_12_31_personnel_auth_03_drop_legacy_password.sql");

    @Test
    void everyMigrationRequiresAnExplicitlyConfirmedSessionDatabase() throws IOException {
        for (String filename : SCRIPTS) {
            String sql = read(filename);
            assertFalse(sql.toUpperCase().contains("USE SHELTER"), filename);
            assertTrue(sql.contains("SET @expected_database"), filename);
            assertTrue(sql.contains("SET @confirmed_database"), filename);
            assertTrue(sql.contains("SET @target_confirmed"), filename);
            assertTrue(sql.contains("CAST(DATABASE() AS BINARY) = CAST(@expected_database AS BINARY)"),
                    filename);
            assertTrue(sql.contains("PREPARE rafiq_target_guard"), filename);
            assertTrue(sql.contains("EXECUTE rafiq_target_guard"), filename);
            assertTrue(sql.contains("__RAFIQ_REFUSED_UNCONFIRMED_DATABASE_TARGET__"), filename);
        }
    }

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
    void verificationScriptOnlyReportsAggregateReadinessWithStrictNullAndBinaryChecks()
            throws IOException {
        String sql = read("2026_12_31_personnel_auth_02_verify_credentials.sql");

        assertTrue(sql.contains("accounts_requiring_reset"));
        assertTrue(sql.contains("ready_pbkdf2_accounts"));
        assertTrue(sql.contains("COUNT(*)"));
        assertFalse(sql.contains("SELECT *"));
        assertFalse(sql.contains("password_hash,"));
        assertTrue(sql.contains("mot_de_passe_algo IS NOT NULL"));
        assertTrue(sql.contains("mot_de_passe_iterations IS NOT NULL"));
        assertTrue(sql.contains("mot_de_passe_salt IS NOT NULL"));
        assertTrue(sql.contains("mot_de_passe_hash IS NOT NULL"));
        assertTrue(sql.contains(
                "CAST(mot_de_passe_algo AS BINARY) = CAST('PBKDF2WithHmacSHA256' AS BINARY)"));
        assertFalse(sql.contains("mot_de_passe_algo = 'PBKDF2WithHmacSHA256'"));
    }

    @Test
    void legacyColumnDropIsGatedAfterStrictCredentialVerification() throws IOException {
        String sql = read("2026_12_31_personnel_auth_03_drop_legacy_password.sql");

        assertTrue(sql.contains("SET @backup_verified = 0"));
        assertTrue(sql.contains("SET @maintenance_window_confirmed = 0"));
        assertTrue(sql.contains("SET @confirm_drop_legacy_password = 0"));
        assertTrue(sql.contains("mot_de_passe_algo IS NOT NULL"));
        assertTrue(sql.contains("mot_de_passe_iterations IS NOT NULL"));
        assertTrue(sql.contains("mot_de_passe_salt IS NOT NULL"));
        assertTrue(sql.contains("mot_de_passe_hash IS NOT NULL"));
        assertTrue(sql.contains(
                "CAST(mot_de_passe_algo AS BINARY) = CAST('PBKDF2WithHmacSHA256' AS BINARY)"));

        int backupGuard = sql.indexOf("IF COALESCE(@backup_verified, 0) <> 1");
        int maintenanceGuard = sql.indexOf("COALESCE(@maintenance_window_confirmed, 0) <> 1");
        int completenessQuery = sql.indexOf("SELECT COUNT(*) INTO incomplete_accounts");
        int incompleteCheck = sql.indexOf("IF incomplete_accounts > 0");
        int strictAlter = sql.indexOf("MODIFY COLUMN mot_de_passe_algo VARCHAR(32) NOT NULL");
        int legacyAbsentBranch = sql.indexOf("IF legacy_column_exists = 0");
        int dropColumn = sql.indexOf("DROP COLUMN mot_de_passe");

        assertTrue(backupGuard >= 0);
        assertTrue(maintenanceGuard > backupGuard);
        assertTrue(completenessQuery > maintenanceGuard);
        assertTrue(incompleteCheck > completenessQuery);
        assertTrue(strictAlter > incompleteCheck);
        assertTrue(legacyAbsentBranch > strictAlter);
        assertTrue(dropColumn > legacyAbsentBranch);
        assertTrue(sql.contains("SIGNAL SQLSTATE '45000'"));
        assertTrue(sql.contains("Colonne legacy deja absente; credentials PBKDF2 valides verifies."));
        assertTrue(Files.isRegularFile(MIGRATIONS.resolve("README_personnel_auth.md")));
    }

    @Test
    void runbookBuildsFreshJarBeforeFirstResetInvocation() throws IOException {
        String readme = read("README_personnel_auth.md");
        int build = readme.indexOf(
                "mvn -f backend\\pom.xml -q -DskipTests clean package");
        int resetCommand = readme.indexOf("java -cp backend\\target\\shelter-1.0-SNAPSHOT.jar");

        assertTrue(build >= 0);
        assertTrue(resetCommand > build);
        assertTrue(readme.contains("@maintenance_window_confirmed"));
        assertTrue(readme.contains("non-zero process exit code"));
        assertTrue(readme.contains("@confirmed_database"));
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
