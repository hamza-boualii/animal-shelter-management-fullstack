-- Personnel authentication migration - step 2: read-only credential readiness.
-- Prints aggregate counts only; never selects or prints credential values.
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

SELECT
    COUNT(*) AS personnel_rows,
    COALESCE(SUM(CASE
        WHEN mot_de_passe_algo IS NOT NULL
         AND CAST(mot_de_passe_algo AS BINARY) = CAST('PBKDF2WithHmacSHA256' AS BINARY)
         AND mot_de_passe_iterations IS NOT NULL
         AND mot_de_passe_iterations >= 100000
         AND mot_de_passe_salt IS NOT NULL
         AND OCTET_LENGTH(mot_de_passe_salt) = 16
         AND mot_de_passe_hash IS NOT NULL
         AND OCTET_LENGTH(mot_de_passe_hash) = 32
        THEN 1 ELSE 0 END), 0) AS ready_pbkdf2_accounts,
    COALESCE(SUM(CASE
        WHEN mot_de_passe_algo IS NOT NULL
         AND CAST(mot_de_passe_algo AS BINARY) = CAST('PBKDF2WithHmacSHA256' AS BINARY)
         AND mot_de_passe_iterations IS NOT NULL
         AND mot_de_passe_iterations >= 100000
         AND mot_de_passe_salt IS NOT NULL
         AND OCTET_LENGTH(mot_de_passe_salt) = 16
         AND mot_de_passe_hash IS NOT NULL
         AND OCTET_LENGTH(mot_de_passe_hash) = 32
        THEN 0 ELSE 1 END), 0) AS accounts_requiring_reset
FROM personnel;

SELECT COUNT(*) AS personnel_session_table_present
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'personnel_session';
