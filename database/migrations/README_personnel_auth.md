# Personnel authentication recovery runbook

These scripts recover existing personnel accounts from the legacy plaintext
`personnel.mot_de_passe` schema to the Phase 1 PBKDF2-HMAC-SHA256 schema without
changing personnel ids or foreign-key relationships.

**Do not execute these scripts automatically or against production without a
verified backup and operator approval.** The application never reads or trusts
the legacy plaintext column. Legacy passwords are not reused or converted
silently; each existing account receives a new operator-chosen password through
the CLI.

## Order of operations

1. **Back up and verify restore capability** for the target database with
   `mysqldump` (or an equivalent managed backup). Confirm the backup can be
   restored in an isolated environment before continuing. Store it securely;
   it contains the legacy column until step 5 is complete.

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

4. **Reset each existing personnel account with a new strong password** using
   the operator CLI. The password must contain at least 12 characters. The CLI
   hashes with the existing PBKDF2 implementation, updates the existing row by
   id, and revokes all active sessions for that account in the same transaction.
   It never prints the password, hash, or salt.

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

   Repeat for every existing account. Give each user their new credential
   through a secure channel and require a normal rotation if policy demands it.

5. **Verify readiness read-only**:

   `database/migrations/2026_12_31_personnel_auth_02_verify_credentials.sql`

   Continue only when `accounts_requiring_reset = 0` and the session table is
   present. This script returns aggregate counts only.

6. **Finalize only after verification**: edit the two flags at the top of

   `database/migrations/2026_12_31_personnel_auth_03_drop_legacy_password.sql`

   from `0` to `1` only after the verified backup exists and step 5 succeeded.
   The script refuses to proceed otherwise, refuses if any account lacks a
   valid PBKDF2 credential, then tightens the PBKDF2 columns to `NOT NULL` and
   drops only the legacy `mot_de_passe` column. It is repeatable if the legacy
   column is already absent.

7. Rebuild the backend JAR from current source (or use `start-rafiq.bat`, which
   now builds before starting) and verify personnel login plus session behavior.
   New accounts can be provisioned with `CreatePersonnel` after the legacy
   column is removed.

## Safety properties

- Additive migration does not drop or overwrite existing data.
- Personnel ids and relationships are preserved.
- Plaintext password authentication is never used as a fallback.
- A password reset updates only the selected account and revokes its sessions.
- The destructive legacy-column drop is explicitly gated and documented last.
