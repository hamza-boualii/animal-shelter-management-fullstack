-- Personnel authentication migration - step 0: read-only inspection.
-- Target database: shelter (override USE only for an isolated test database).
-- This script never reads or prints password values, hashes, salts, or tokens.
USE shelter;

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
