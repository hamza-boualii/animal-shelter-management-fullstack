-- Personnel authentication migration - step 3: guarded legacy cleanup.
-- Target database: shelter (override USE only for an isolated test database).
--
-- PREREQUISITES (all mandatory):
--   1. A verified backup/restore point of this database exists.
--   2. Step 1 was applied and every existing personnel account was reset through
--      the operator CLI (ResetPersonnelPassword), never by reusing plaintext.
--   3. Step 2 reports accounts_requiring_reset = 0.
--
-- This script refuses to run unless BOTH operator confirmation flags below are
-- deliberately changed to 1. Do not automate this step.
USE shelter;

SET @backup_verified = 0;
SET @confirm_drop_legacy_password = 0;

DROP PROCEDURE IF EXISTS finalize_personnel_password_migration;

DELIMITER //
CREATE PROCEDURE finalize_personnel_password_migration()
BEGIN
    DECLARE legacy_column_exists INT DEFAULT 0;
    DECLARE incomplete_accounts INT DEFAULT 0;

    IF @backup_verified <> 1 OR @confirm_drop_legacy_password <> 1 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Refus: confirmez la sauvegarde verifiee et la suppression legacy.';
    END IF;

    SELECT COUNT(*) INTO legacy_column_exists
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'personnel'
      AND COLUMN_NAME = 'mot_de_passe';

    IF legacy_column_exists = 0 THEN
        SELECT 'Colonne legacy deja absente.' AS statut;
    ELSE
        SELECT COUNT(*) INTO incomplete_accounts
        FROM personnel
        WHERE NOT (
            mot_de_passe_algo = 'PBKDF2WithHmacSHA256'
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

        ALTER TABLE personnel DROP COLUMN mot_de_passe;

        SELECT 'Colonne legacy supprimee apres verification.' AS statut;
    END IF;
END//
DELIMITER ;

CALL finalize_personnel_password_migration();
DROP PROCEDURE IF EXISTS finalize_personnel_password_migration;
