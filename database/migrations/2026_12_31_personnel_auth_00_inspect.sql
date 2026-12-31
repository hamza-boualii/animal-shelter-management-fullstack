-- Personnel authentication migration - step 0: read-only inspection.
-- Confirm the target database before execution:
--   * select the intended database in the client session before sourcing this file
--     (for example with `mysql --database=shelter < this_file`);
--   * set @expected_database and @confirmed_database to the same exact name.
-- The script refuses to continue unless the session database matches and the
-- confirmation is exact. Do not run clients with force/continue-on-error.
-- This script never reads or prints password values, hashes, salts, or tokens.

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

SELECT DATABASE() AS target_database;

SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'personnel'
ORDER BY ORDINAL_POSITION;

SELECT COUNT(*) AS personnel_rows FROM personnel;

SELECT TABLE_NAME
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'personnel_session';
