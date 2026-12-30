# Shreyas HRMS — secure administrator deployment

This branch reconciles the latest AI Studio source archive with the prior
reviewed secure-administrator deployment. The new optional-database workflow
and environment variable names are supported. It retains the secure server-side
sessions, API authorization, workspace scoping, and complete frontend from
the reviewed version instead of reintroducing regressions in the new archive.
Private payslip/insurance PDFs and unreferenced screenshots are excluded.
The insurance sample is a clearly fictional test document.

## Security scope (review before deploying)

This is an administrator-only rollout, not a finished multi-user HR platform.
The server-configured Super Admin can create additional **Full Access Admin**
accounts after connecting Hostinger MySQL. They can access all workspace data,
including payroll, but only the Super Admin can manage accounts. The browser's
old default passcode, legacy local admin accounts and employee portal credentials
are not valid server credentials. Public candidate links are disabled; internal
manual/AI draft entry and administrator Hola preview remain available.
Do not use real HR records until the operator has reviewed these limits.

- Server-only credentials; random opaque, revocable 8-hour sessions in HttpOnly,
  Secure, SameSite=Strict production cookies. Session store and login limits
  are process-local, so restart invalidates sessions. Use one Node process
  (or implement a shared session/rate-limit store before horizontal scaling).
- **Four-digit PIN option (requested by the repository owner):** the server
  now requires exactly four ASCII digits in SUPER_ADMIN_PASSWORD. This is
  substantially weaker than a long password or passkey. Five consecutive
  invalid attempts within an hour trigger a one-hour account-wide lockout,
  including otherwise-correct attempts. The limiter is in memory and resets on
  process restart; it is not protection against determined guessing or denial
  of service. Restrict the deployment to trusted devices/networks (or use a
  separate authenticated access gateway) before entering real HR records.
  Do not reuse the PIN from another system. Leading zeros are accepted.
- All data and AI APIs, including AI scanning/generation and database read,
  test, write and delete, require a verified administrator session. Mutating requests
  require a same-origin custom header. Only non-secret health/auth status and
  login/logout are publicly reachable. Public registration is always blocked.
  Missing auth configuration fails closed. Additional administrators use
  a 16–256 character password, salted scrypt hashes in a separate MySQL
  account table, independent login throttling, and no public registration.
  Owner-only account-management APIs never return password hashes. Each
  protected request by an additional admin checks that the persisted account
  still exists and matches the session revision. Revoking/recreating an account
  invalidates previous sessions, including across processes. Already downloaded
  local workspace copies cannot be remotely erased.
- The backend enforces one provider, one workspace key and one table from
  server configuration. The browser cannot change those values or supply
  database credentials. Modern Supabase secret keys and legacy service-role
  keys are supported. Hostinger MySQL reads DATABASE_URL on the server and uses
  parameter-bound SQL with a fixed table and workspace key.
- Remote snapshots do not store or return the disabled legacy employee portal
  plaintext password. Existing backups or browser copies may still contain
  old credentials; keep them private and do not reuse them.
- The UI still uses localStorage for workspace records. A logged-out browser's
  local data may remain on disk; use a trusted, dedicated administrator device,
  not shared/public computers. Do not interpret browser sign-out as secure
  erasure of existing data.
- Synchronization is whole-snapshot, not per-record transactional sync; by
  default it is manual. MySQL uses manual sync and atomic stale-version rejection;
  other providers require explicit opt-in to auto-sync each session.
  Use one editing device at a time, keep backups, and avoid conflicting writes.
  A push replaces the remote workspace snapshot. Pull replaces matching local
  records. A full production multi-user release needs record-level authorization,
  a shared identity/session store, concurrent-write control, and securely scoped
  invitation/employee APIs.
- The old ZIP and hardcoded login appeared in repository history. Removing the
  ZIP from this branch does not remove old commits. Treat the historic password
  as compromised; rotate it anywhere it was reused, restrict the repository
  visibility, and arrange history cleanup if sensitive files were exposed.
  No actual keys belong in this repository.

## Hostinger deployment (test on a temporary domain first)

1. Review the pull request; deploy the verified branch to a new **Node.js Web
   App**, not an HTML/PHP site or static-only Vite deployment. Back up the
   existing site and export its local HRMS data before switching domains.
2. Select **Express** (or Other if needed to expose build settings), **Node.js**
   runtime, Node **24.x** recommended (minimum 22.18), **npm**, root `./`.
   Use build command `npm run build`, entry file `server.ts`, start command
   `npm start` if the interface requests one. Vite's output is `dist`. Do not
   choose a static-only deployment type: the server must be running.
3. Add the following environment variables in Hostinger, not in a committed
   file. Use the exact HTTPS origin assigned to the test app, then update
   APP_URL to the final origin when switching domains. Hostinger supplies
   PORT if it needs a specific one.

```dotenv
NODE_ENV=production
APP_URL=https://your-temporary-hrms-domain.example
SUPER_ADMIN_USERNAME=your_admin_username
SUPER_ADMIN_PASSWORD=REPLACE_WITH_YOUR_4_DIGIT_PASSCODE
SUPER_ADMIN_DISPLAY_NAME=Shreyas HR Administrator
DB_WORKSPACE_KEY=shreyas-test
# Optional: add a separate Gemini key later for AI features.
```

Leave DB_PROVIDER and the other database variables absent until the app is
running. Unconfigured database mode is browser-only. Invalid database scope
configuration disables synchronization without terminating the Express server.
A missing or invalid administrator configuration leaves the website running
but prevents login and protected API access. Older HRMS_ADMIN_USERNAME,
HRMS_ADMIN_PASSWORD, HRMS_ADMIN_DISPLAY_NAME and HRMS_WORKSPACE_KEY remain
compatible fallbacks; use the new names above for fresh deployments.

4. **Recommended: Hostinger MySQL (included in eligible plans).** After
   verifying the root and /api/health, open Hostinger → Databases →
   Hostinger MySQL → Create (or Assign from plan). Hostinger provides the
   private DATABASE_URL automatically. It should be a mysql:// URL using
   the local host 127.0.0.1 and database credentials (URL-encoded as needed).
   Do not expose, copy to GitHub, or send the URL in chat. The server adapter
   deliberately accepts local MySQL only; external databases can use the
   existing other providers. Keep the existing administrator configuration,
   add the following settings, and redeploy:

```dotenv
DB_PROVIDER=mysql
DB_WORKSPACE_KEY=shreyas-test
MYSQL_TABLE=hrms_workspace_state
```

   In HRMS Settings → Database & Backup, refresh status, select Hostinger
   MySQL, and click Test Connection. The server creates its workspace table
   if absent; it does not overwrite existing rows during the test. Push
   and Pull remain manual for MySQL. The first push can initialize an empty
   workspace; if a snapshot already exists, pull it before saving. A stale
   version is rejected; back up the browser copy and pull the latest version
   before manually reconciling changes. Use a disposable test workspace and
   fictional data first. The existing JSON
   backup/restore format is unchanged. This is still snapshot storage; it
   does not yet create separate relational employee/payroll tables.

   **Add Admin:** Sign in as the configured Super Admin. Open Settings →
   Roles & Permissions → Add Admin. Enter a name, unique username, and
   a strong password of at least 16 characters; confirm that the account
   will have access to every company, payroll record and document. The
   server creates the separate `hrms_admin_accounts` table (the database
   user must have CREATE, SELECT, INSERT and DELETE privileges). Do not use
   that reserved table name for MYSQL_TABLE. Additional admins sign in with
   their username and password on the same screen. The Super Admin still
   uses their existing four-digit PIN. Revoke an account to end its sessions;
   for password reset, revoke then recreate. Back up the account table
   separately from workspace JSON. Legacy admin records are reference only.
   Restricted-role or employee logins are not enabled. Do not grant full
   access to anyone who should see only one company or module.

   **Alternative: Supabase.** Verify the deployed root and /api/health before linking a database. In
   Hostinger's Node.js dashboard, use Databases → Connect → Supabase, select
   your intended project, and verify the following environment variables
   before redeploying. The wizard may not supply the application's
   provider, workspace and table settings; add these yourself if absent.

```dotenv
DB_PROVIDER=supabase
DB_WORKSPACE_KEY=shreyas-test
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_SECRET_KEY=YOUR_SERVER_ONLY_SECRET_KEY
SUPABASE_TABLE=hrms_workspace_state
```

If using a legacy service-role JWT instead, set SUPABASE_SERVICE_ROLE_KEY
instead of SUPABASE_SECRET_KEY. Never use an anon/publishable key. Remove
unused custom REST fields from the deployment screen. Do not commit a filled
.env file.

In the Supabase project's SQL editor (new or reviewed staging database), run:

```sql
CREATE TABLE IF NOT EXISTS public.hrms_workspace_state (
  workspace_key TEXT PRIMARY KEY,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.hrms_workspace_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.hrms_workspace_state FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.hrms_workspace_state TO service_role;
```

5. Deploy and open `https://your-app/api/health`. A JSON response with
   `{"ok":true}` confirms the server has valid auth configuration. Sign in
   in the UI using the configured username/password. Settings > Database
   should show the environment-configured provider, workspace and table.
   Select Supabase and run **Test Connection**. First test push/pull in a disposable staging
   workspace with fictional records. Before syncing an existing workspace,
   export a local backup and preserve the remote data. Do not push empty/demo
   data over an existing remote snapshot. Keep auto-sync disabled until verified.
6. Only after reviewing the limitations above and validating the data should
   an operator plan the migration of the live domain. This branch does not
   change DNS, hosting, real database data or production credentials.

## Local development and tests

Use Node 24. Create a private .env from .env.example and configure a local
NODE_ENV=development, APP_URL=http://localhost:3000, a unique administrator username and four-digit passcode,
and DB_PROVIDER=local. Run:

```bash
npm ci
npm run lint
npm run build
npm test
npm run dev
```

The automated tests start an isolated server and temporary local data directory.
They cover unauthorized/forged sessions, cookie attributes, origin and CSRF
validation, scope rejection, snapshot roundtrip, legacy password removal,
logout, missing/invalid database configuration, blocked public registration, and
missing/invalid administrator passcodes fail-closed behavior and account-wide throttling. They do not contact
a real Supabase or Gemini project.

The local backend is Node.js file storage under .data by default, or the
server-only HRMS_DATA_DIR if set. The folder must be protected and persistent.
Build warnings about large chunks and an ineffective dynamic import are
non-blocking; bundle optimization is a separate task.

MySQL adapter and administrator tests cover URL validation, scoped prepared
statements, creation, conflict protection, snapshot CRUD with a mock SQL driver,
owner-only account creation, revocation, session validity, authentication limits,
and fail-closed behavior with missing configuration. To run the opt-in actual engine integration test, set
HRMS_MYSQL_TEST_URL to a **disposable local** MySQL database connection URL
with permission to create/drop a randomly named test workspace table and create
/remove isolated test admin rows, then run
`npm test`. Never point automated testing at your live HR database.
