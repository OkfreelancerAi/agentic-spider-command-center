# Launch checklist

This repository is a Next.js application. A green local build is necessary but does not prove that hosted environment variables, database migrations, or third-party services are configured.

## Local smoke test

1. Install the repository's locked dependencies with `npm ci`.
2. Copy `.env.example` to `.env.local`; leave unavailable integrations unset. Never add real secrets to Git.
3. Run `npm test`, `npm run build`, then `npm run start` and open the local site.
4. Check the home page and `/collab`. For database-backed features, configure a disposable PostgreSQL database and run `npm run db:migrate` before testing.
5. Verify the app's public routes return expected status codes and inspect server logs for missing configuration. Do not claim payment or deployment success based on a challenge page or build alone.

## Vercel launch

- Import the correct GitHub repository and select the intended production branch; this PR targets `feat/revenue-community-marketplace`, not necessarily `main`.
- Confirm the Vercel project uses the repository root, a supported Node version, and the standard Next.js build command `npm run build`.
- Configure server-only Sensitive environment variables in the correct Preview/Production environments. Add only values required by the selected feature; never use `NEXT_PUBLIC_` for secrets.
- Back up PostgreSQL, apply migrations with `npm run db:migrate`, and verify `schema_migrations` plus the required tables.
- Deploy to Preview first. Verify HTTP health, page rendering, API routes, database access and logs. Promote to Production only after owner review and rollback planning.

## GitHub Actions runner billing

A workflow cannot fix an account-level billing/usage lock. The repository owner or billing administrator must resolve that restriction in GitHub billing/settings, then rerun the blocked workflow. A failed-to-start job is not a test result; use an authorized local/hosted runner as a temporary validation path and report it separately from Actions.

## Collaboration rooms

- Run migration `0006_collaboration_rooms.sql` before using `/collab`.
- Open `/collab`, create a room, and share both the Room ID and one-time invite code privately. Teammates enter both to join; room messages refresh every five seconds.
- Room membership tokens are stored in the browser's `sessionStorage`; clearing that session loses access on that device. Treat them as passwords.
- Rooms expire after seven days. This initial feature is not end-to-end encrypted and has no account identity, moderation, or configurable rate limit. Do not use it for secrets or sensitive customer data; add those controls before public launch.

## Before enabling paid production traffic

Follow [the x402 production readiness gates](x402-production-readiness.md). In particular, prove facilitator compatibility, receipt validation, replay/reconciliation, cost evidence, database backup/restore and the product's actual deliverable. No code change can resolve external billing locks, grant cloud access, provision credentials, or establish that a deployment succeeded.
