# Personnel authentication recovery runbook

These scripts recover existing personnel accounts from the legacy plaintext
`personnel.mot_de_passe` schema to the Phase 1 PBKDF2-HMAC-SHA256 schema without
changing personnel ids or foreign-key relationships.

**Do not execute these scripts automatically or against production without a
verified backup and operator approval.** The application never reads or trusts
the legacy plaintext column. Legacy passwords are not reused or converted
silently; each existing account receives a new operator-chosen password through
the CLI.

## Database targeting safeguard

The SQL scripts no longer rely on an embedded `USE shelter`. Before sourcing any
script:

1. Select the intended database in the MySQL client session, for example with
   `mysql --host=<host> --user=<user> --password --database=<target>`.
2. In the script header, set `@expected_database` and `@confirmed_database` to
   the same exact target database name.
3. Do not use a client option that continues after errors (`--force`).

Each script refuses to run unless `DATABASE()` and both variables match exactly.
A refusal reports `__RAFIQ_REFUSED_UNCONFIRMED_DATABASE_TARGET__` and performs no
migration work. Repeat the target confirmation before every script.

## Order of operations

1. **Back up and verify restore capability** for the target database with
   `mysqldump` (or an equivalent managed backup). Confirm the backup can be
   restored in an isolated environment before continuing. Store it securely;
   it contains the legacy column until step 7 is complete.

2. **Inspect read-only**:

   `database/migrations/2026_12_31_personnel_auth_00_inspect.sql`

   Confirm which legacy and PBKDF2 columns exist and how many personnel rows
   exist. Do not print password, hash, salt, or token values.

3. **Apply the additive schema migration**:

   `database/migrations/2026_12_31_personnel_auth_01_add_pbkdf2_columns.sql`

   This is repeatable/idempotent where practical. It adds only missing nullable
   PBKDF2 columns, preserves every existing row/id/foreign key, leaves the
   legacy column untouched, and creates `personnel_session` if absent. It is
   safe for legacy and partially migrated schemas.

4. **Build the backend from the current source before using the reset CLI**:

   From the repository root:

   ```bat
   mvn -f backend\pom.xml -q -DskipTests clean package
   ```

   The reset command below uses `backend\target\shelter-1.0-SNAPSHOT.jar`.
   Always rebuild it from the current checkout before the first reset; a JAR
   from an older checkout may not contain the current recovery tool.

5. **Reset each existing personnel account with a new strong password** using
   the freshly built operator CLI. The password must contain at least 12
   characters. The CLI hashes with the existing PBKDF2 implementation, updates
   the existing row by id, and revokes all active sessions for that account in
   the same transaction. It never prints the password, hash, or salt, clears
   password buffers on exit, and returns a non-zero process exit code on every
   failure.

   From the repository root (set `SHELTER_DB_HOST`, `SHELTER_DB_PORT`,
   `SHELTER_DB_USER`, and `SHELTER_DB_PASSWORD` if they differ from the local
   defaults):

   ```bat
   set SHELTER_DB_NAME=shelter
   java -cp backend\target\shelter-1.0-SNAPSHOT.jar tn.enicarthage.shelter.tools.ResetPersonnelPassword --username admin
   ```

   Select exactly one target with `--id <id>`, `--username <name>`, or
   `--email <email>`. On a console the CLI prompts twice without echoing. In a
   non-interactive context, pass `--password-stdin` and provide the new
   password on stdin through the operator's secret channel; never put it in
   command-line arguments or logs.

   Repeat for every existing account. Check the process exit code after every
   invocation and stop on any non-zero result. Give each user their new
   credential through a secure channel and require a normal rotation if policy
   demands it.

6. **Verify readiness read-only**:

   `database/migrations/2026_12_31_personnel_auth_02_verify_credentials.sql`

   Continue only when `accounts_requiring_reset = 0` and the session table is
   present. This script returns aggregate counts only. Its readiness predicate
   explicitly rejects every `NULL` PBKDF2 field and compares the algorithm name
   byte-for-byte so it matches Java's exact algorithm check.

7. **Finalize only during a maintenance window**: stop the backend, reset CLI,
   frontend, scripts, and every other application writer. Then edit
   `database/migrations/2026_12_31_personnel_auth_03_drop_legacy_password.sql`:

   - confirm the target database in its header;
   - set `@backup_verified`, `@maintenance_window_confirmed`, and
     `@confirm_drop_legacy_password` to `1` only after the verified backup
     exists, writers are stopped, and step 6 succeeded.

   `database/migrations/2026_12_31_personnel_auth_03_drop_legacy_password.sql`

   The script refuses to proceed unless all confirmations pass and every
   personnel account has valid non-null PBKDF2 credentials with an exact
   algorithm match. It then tightens the PBKDF2 columns to `NOT NULL` and drops
   only the legacy `mot_de_passe` column when present. If the legacy column is
   already absent, it still verifies credential readiness before reporting
   success. Restart applications only after the script completes successfully.

8. Relaunch with `start-rafiq.bat` (which rebuilds the backend from current
   source before startup) and verify personnel login plus session behavior.
   New accounts can be provisioned with `CreatePersonnel` after the legacy
   column is removed.

## Safety properties

- Additive migration does not drop or overwrite existing data.
- Personnel ids and relationships are preserved.
- Plaintext password authentication is never used as a fallback.
- A password reset updates only the selected account and revokes its sessions.
- Login and password reset serialize on the account credential row, so an
  in-flight old-password login cannot create a session after reset.
- Cleanup cannot drop the legacy column until every account has non-null,
  exactly matching PBKDF2 credentials, and writers are stopped.
- The destructive legacy-column drop is explicitly gated and documented last.
