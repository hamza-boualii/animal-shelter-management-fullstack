-- Personnel authentication migration - step 3: guarded legacy cleanup.
--
-- PREREQUISITES (all mandatory):
--   1. A verified backup/restore point of this database exists.
--   2. Step 1 was applied and every existing personnel account was reset through
--      the operator CLI (ResetPersonnelPassword), never by reusing plaintext.
--   3. Step 2 reports accounts_requiring_reset = 0.
--   4. An application maintenance window is active and every application writer
--      (backend, reset CLI, scripts, and other database clients) is stopped.
--
-- This script refuses to run unless the target database is explicitly selected
-- and confirmed and ALL THREE operator confirmation flags below are deliberately
-- changed to 1. Do not automate this step.

SET @expected_database = 'shelter';
SET @confirmed_database = '';
SET @target_confirmed = (
    @expected_database IS NOT NULL
    AND @confirmed_database IS NOT NULL
    AND DATABASE() IS NOT NULL
    AND CAST(@expected_database AS BINARY) = CAST(@confirmed_database AS BINARY)
    AND CAST(DATABASE() AS BINARY) = CAST(@expected_database AS BINARY)
);
SET @target_guard_sql = IF(@target_confirmed,
    'SELECT ''Cible confirmee'' AS target_check',
    'CALL __RAFIQ_REFUSED_UNCONFIRMED_DATABASE_TARGET__()');
PREPARE rafiq_target_guard FROM @target_guard_sql;
EXECUTE rafiq_target_guard;
DEALLOCATE PREPARE rafiq_target_guard;

SET @backup_verified = 0;
SET @maintenance_window_confirmed = 0;
SET @confirm_drop_legacy_password = 0;

DROP PROCEDURE IF EXISTS finalize_personnel_password_migration;

DELIMITER //
CREATE PROCEDURE finalize_personnel_password_migration()
BEGIN
    DECLARE legacy_column_exists INT DEFAULT 0;
    DECLARE incomplete_accounts INT DEFAULT 0;

    IF @target_confirmed IS NULL OR @target_confirmed <> 1 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Refus: base cible non confirmee.';
    END IF;

    IF COALESCE(@backup_verified, 0) <> 1
       OR COALESCE(@maintenance_window_confirmed, 0) <> 1
       OR COALESCE(@confirm_drop_legacy_password, 0) <> 1 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Refus: confirmez sauvegarde, maintenance et suppression legacy.';
    END IF;

    SELECT COUNT(*) INTO incomplete_accounts
    FROM personnel
    WHERE NOT (
        mot_de_passe_algo IS NOT NULL
        AND CAST(mot_de_passe_algo AS BINARY) = CAST('PBKDF2WithHmacSHA256' AS BINARY)
        AND mot_de_passe_iterations IS NOT NULL
        AND mot_de_passe_iterations >= 100000
        AND mot_de_passe_salt IS NOT NULL
        AND OCTET_LENGTH(mot_de_passe_salt) = 16
        AND mot_de_passe_hash IS NOT NULL
        AND OCTET_LENGTH(mot_de_passe_hash) = 32
    );

    IF incomplete_accounts > 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Refus: certains comptes ne disposent pas de credentials PBKDF2 valides.';
    END IF;

    ALTER TABLE personnel
        MODIFY COLUMN mot_de_passe_algo VARCHAR(32) NOT NULL
            DEFAULT 'PBKDF2WithHmacSHA256',
        MODIFY COLUMN mot_de_passe_iterations INT NOT NULL,
        MODIFY COLUMN mot_de_passe_salt VARBINARY(16) NOT NULL,
        MODIFY COLUMN mot_de_passe_hash VARBINARY(32) NOT NULL;

    SELECT COUNT(*) INTO legacy_column_exists
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'personnel'
      AND COLUMN_NAME = 'mot_de_passe';

    IF legacy_column_exists = 0 THEN
        SELECT 'Colonne legacy deja absente; credentials PBKDF2 valides verifies.' AS statut;
    ELSE
        ALTER TABLE personnel DROP COLUMN mot_de_passe;
        SELECT 'Colonne legacy supprimee apres verification.' AS statut;
    END IF;
END//
DELIMITER ;

CALL finalize_personnel_password_migration();
DROP PROCEDURE IF EXISTS finalize_personnel_password_migration;
