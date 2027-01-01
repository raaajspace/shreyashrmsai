# Squad Engagement and Careers rollout

This PR is additive. No existing MySQL data, schemas, credentials, or production authorization settings are modified. It introduces two isolated tables in the **same** configured MySQL database: `hrms_engagement_records_v1` and `hrms_engagement_locks_v1`. All writes are prepared, workspace-scoped, record-level and serialized in InnoDB transactions. No destructive SQL or fallback DB. The old HR workspace, Squad, accounts and media tables are preserved. Existing payroll figures and calculation rules are unchanged; optional verified actual attendance days are entered while issuing payroll.

## Before deployment

1. Back up the existing database and application. Test restore to a disposable database, not production.
2. Test this PR on a staging copy with separate workspace/credentials. The existing MySQL URL/server configuration is reused; ensure CREATE/SELECT/INSERT/UPDATE permissions for the new tables.
3. Set `SQUAD_REPORT_IDENTITY_KEY` to 32 random bytes represented by 64 hex characters privately in Hostinger. Keep stable, protect and back up separately. NEVER commit the secret. Anonymous reporting stays disabled if missing. Ordinary admin views (including Super Admin) do not return identity mappings or private recognition entries; privileged server/database operators and identifying report contents are outside that guarantee.
4. Assign independent permissions in Roles & Permissions, particularly engagement.posh and engagement.incidents. Confirm internal reporting process, reviewer assignments, privacy, evidence retention and case handling with HR before enabling for employees. Anonymous case updates are in-app, not sensitive push payloads.
5. Ensure APP_URL matches https://hrms.shreyasops.com, deploy backend and frontend together. New public routes /jobs and /jobs/:id must be SPA-served; /api/jobs* served by Node.
6. On first scheduled reconciliation (approximately one minute), already-completed service milestones are awarded to active employees, with 500 at six months and 500 at the first year, 1000 each later year. Stories are rewarded from activation onward; old stories are not backfilled. No attendance points are inferred from paid days or LOP. HR must enter verified actual attendance days on future payroll; only Paid slips qualify. Reversal generates a compensating transaction.
7. Verify referral attribution in staging, publish a job with custom fields and share link. Verify direct and referral browser submissions, original form snapshot after edits, and link candidate to an actual active joined employee only after HR verification. No forced Android installation.
8. No duplicate Chat or Squad Life. Case replies are isolated to Speak Up. FCM announcement flow remains unchanged; engagement updates are in-app.
9. Current new attachments are bounded images/PDF embedded in isolated records; large video proof and external protected object storage are not implemented. Existing Feed media is unchanged. Monitor MySQL size and query/connection limits. Existing careers-related repository images are reused; the external careers website media was not independently accessible during this implementation.
10. Android API documentation: `docs/SHREYAS-SQUAD-API.txt`. Integrate only once deployed. Do not give Android admin APIs or database credentials.

## Rollback

Redeploy the prior application release; the two new tables can remain untouched. Do not drop them or restore an old database over the live database. If new feature settings fail, investigate without deleting data.

## Testing

TypeScript check and production build; local fixture and HTTP route tests. Actual MySQL engine checks require a disposable test DB and are not run against production. Live deployment, visual device testing, FCM and external media import require separate acceptance.
