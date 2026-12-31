-- Personnel authentication migration - step 1: additive, ID-preserving schema.
--
-- This migration is intentionally additive and repeatable:
--   * existing rows, ids, foreign keys and the legacy mot_de_passe column stay intact;
--   * missing PBKDF2 columns are added as nullable until credentials are reset;
--   * existing legacy and partially migrated schemas are both supported.
--
-- Do NOT drop the legacy column here. Run step 3 only after every account has
-- been reset through ResetPersonnelPassword and a verified backup exists.
--
-- Confirm the target database before execution:
--   * select the intended database in the client session before sourcing this file;
--   * set @expected_database and @confirmed_database to the same exact name.
-- The script refuses to continue unless the session database matches and the
-- confirmation is exact. Do not run clients with force/continue-on-error.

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

DROP PROCEDURE IF EXISTS migrate_personnel_auth_columns;

DELIMITER //
CREATE PROCEDURE migrate_personnel_auth_columns()
BEGIN
    IF @target_confirmed IS NULL OR @target_confirmed <> 1 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Refus: base cible non confirmee.';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'personnel'
          AND COLUMN_NAME = 'mot_de_passe_algo'
    ) THEN
        ALTER TABLE personnel
            ADD COLUMN mot_de_passe_algo VARCHAR(32) NULL AFTER email;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'personnel'
          AND COLUMN_NAME = 'mot_de_passe_iterations'
    ) THEN
        ALTER TABLE personnel
            ADD COLUMN mot_de_passe_iterations INT NULL AFTER mot_de_passe_algo;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'personnel'
          AND COLUMN_NAME = 'mot_de_passe_salt'
    ) THEN
        ALTER TABLE personnel
            ADD COLUMN mot_de_passe_salt VARBINARY(16) NULL AFTER mot_de_passe_iterations;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'personnel'
          AND COLUMN_NAME = 'mot_de_passe_hash'
    ) THEN
        ALTER TABLE personnel
            ADD COLUMN mot_de_passe_hash VARBINARY(32) NULL AFTER mot_de_passe_salt;
    END IF;

    CREATE TABLE IF NOT EXISTS personnel_session (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        personnel_id INT NOT NULL,
        token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        expires_at DATETIME NOT NULL,
        revoked_at DATETIME NULL,
        last_used_at DATETIME NULL,
        CONSTRAINT uq_personnel_session_token UNIQUE (token_hash),
        CONSTRAINT fk_personnel_session_personnel
            FOREIGN KEY (personnel_id) REFERENCES personnel(id) ON DELETE CASCADE,
        INDEX idx_personnel_session_personnel (personnel_id),
        INDEX idx_personnel_session_expires (expires_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
END//
DELIMITER ;

CALL migrate_personnel_auth_columns();
DROP PROCEDURE IF EXISTS migrate_personnel_auth_columns;
