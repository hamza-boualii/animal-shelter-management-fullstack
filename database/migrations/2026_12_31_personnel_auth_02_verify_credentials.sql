-- Personnel authentication migration - step 2: read-only credential readiness.
-- Target database: shelter (override USE only for an isolated test database).
-- Prints aggregate counts only; never selects or prints credential values.
USE shelter;

SELECT
    COUNT(*) AS personnel_rows,
    COALESCE(SUM(CASE
        WHEN mot_de_passe_algo = 'PBKDF2WithHmacSHA256'
         AND mot_de_passe_iterations >= 100000
         AND mot_de_passe_salt IS NOT NULL
         AND OCTET_LENGTH(mot_de_passe_salt) = 16
         AND mot_de_passe_hash IS NOT NULL
         AND OCTET_LENGTH(mot_de_passe_hash) = 32
        THEN 1 ELSE 0 END), 0) AS ready_pbkdf2_accounts,
    COALESCE(SUM(CASE
        WHEN mot_de_passe_algo = 'PBKDF2WithHmacSHA256'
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
