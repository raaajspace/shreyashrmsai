# Shreyas HRMS — secure administrator deployment

This branch restores the React/Vite frontend, Express server, original brand assets
and dependency lock from the previously uploaded source archive. It deliberately
excludes unreferenced HR documents and screenshots that were in the archive.
The insurance sample is a clearly fictional test document.

## Security scope (review before deploying)

This is an administrator-only rollout, not a finished multi-user HR platform.
The only login is the server-configured Super Admin. The browser's old default
passcode, locally defined admin accounts and employee portal credentials are not
valid server credentials. Public candidate links are disabled; internal
manual/AI draft entry and administrator Hola preview remain available.
Do not use real HR records until the operator has reviewed these limits.

- Server-only credentials; random opaque, revocable 8-hour sessions in HttpOnly,
  Secure, SameSite=Strict production cookies. Session store and login limits
  are process-local, so restart invalidates sessions. Use one Node process
  (or implement a shared session/rate-limit store before horizontal scaling).
- Every non-health API, including AI scanning/generation and database read,
  test, write and delete, requires the Super Admin session. Mutating requests
  require a same-origin custom header. Missing auth configuration fails closed.
- The backend enforces one provider, one workspace key and one table from
  server configuration. The browser cannot change those values or supply
  database credentials. Modern Supabase secret keys and legacy service-role
  keys are supported.
- Remote snapshots do not store or return the disabled legacy employee portal
  plaintext password. Existing backups or browser copies may still contain
  old credentials; keep them private and do not reuse them.
- The UI still uses localStorage for workspace records. A logged-out browser's
  local data may remain on disk; use a trusted, dedicated administrator device,
  not shared/public computers. Do not interpret browser sign-out as secure
  erasure of existing data.
- Synchronization is whole-snapshot, not per-record transactional sync; by
  default it is manual and auto-sync must be explicitly re-enabled each session.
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
HRMS_ADMIN_USERNAME=your_admin_username
HRMS_ADMIN_PASSWORD=REPLACE_WITH_A_UNIQUE_16_PLUS_CHARACTER_PASSWORD
HRMS_ADMIN_DISPLAY_NAME=Shreyas HR Administrator
HRMS_WORKSPACE_KEY=shreyas-main
DB_PROVIDER=supabase
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_SECRET_KEY=YOUR_SERVER_ONLY_SECRET_KEY
SUPABASE_TABLE=hrms_workspace_state
# GEMINI_API_KEY=YOUR_AI_KEY (optional; AI features require it)
```

If using a legacy service-role JWT instead, set SUPABASE_SERVICE_ROLE_KEY
instead of SUPABASE_SECRET_KEY. Never use an anon/publishable key. Remove
unused custom REST fields from the deployment screen. Do not commit a filled
.env file.

4. In the Supabase project's SQL editor (new or reviewed staging database), run:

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
   Run **Test Connection**. First test push/pull in a disposable staging
   workspace with fictional records. Before syncing an existing workspace,
   export a local backup and preserve the remote data. Do not push empty/demo
   data over an existing remote snapshot. Keep auto-sync disabled until verified.
6. Only after reviewing the limitations above and validating the data should
   an operator plan the migration of the live domain. This branch does not
   change DNS, hosting, real database data or production credentials.

## Local development and tests

Use Node 24. Create a private .env from .env.example and configure a local
APP_URL=http://localhost:3000, a unique administrator username/password,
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
logout and missing-configuration fail-closed behavior. They do not contact
a real Supabase or Gemini project.

The local backend is Node.js file storage under .data by default, or the
server-only HRMS_DATA_DIR if set. The folder must be protected and persistent.
Build warnings about large chunks and an ineffective dynamic import are
non-blocking; bundle optimization is a separate task.
