# BTMX Matrix Nexus — P1.1 Production Hardening

Canonical domain chain: **WORK → PROOF → REPUTATION**.

MatrixBeater orchestrates discovery, matching, jobs and workflow transitions. Revenue and settlement remain separate from reputation.

## Added implementation assets

- `db/migrations/0001_btmx_matrix_nexus.sql`: PostgreSQL schema for users, projects, tasks, proofs, validator decisions, immutable reputation entries, audit logs, agent jobs, worker telemetry, revenue, settlements and normalized opportunities.
- `lib/matrixbeater/types.ts`: shared domain contracts, deterministic 35/25/20/20 contributor scoring and dependency-aware health derivation.

## Important invariants

1. Wallet addresses are unverified until a server-verified signature challenge succeeds. A submitted address is not authentication.
2. Reputation is sourced from append-only `reputation_entries`; the `user_reputation` view is the aggregate projection. Never update a score as the source of truth.
3. Proof submissions are idempotent and unique per task/contributor. The schema currently permits one proof record per contributor per task; use explicit revision rows if resubmission is later required.
4. Validators cannot validate their own work. Enforce this in the authenticated validation transaction, not only in the UI.
5. A proof decision is aggregated from distinct validator votes. The service must atomically set APPROVED/REJECTED only when the configured quorum is reached. The migration stores the required quorum but does not implement that service.
6. Revenue records describe amounts owed/allocated. Settlement records represent independently verified payment outcomes. Reputation awards are not payments.
7. Financial status changes, role changes, validation decisions and admin actions must write audit events in the same database transaction as the state change.
8. Job payloads must not contain secrets, signing keys or unredacted payment credentials.
9. MatrixBeater health must derive from database and queue connectivity, recent worker heartbeats, discovery freshness and validation freshness. Missing telemetry is degraded/unhealthy, never fabricated healthy.

## Matching

`scoreContributor` normalizes all inputs to 0–100 and calculates:

- Reputation: 35%
- Completion rate: 25%
- Validator trust: 20%
- Task skill match: 20%

The API should return the score, component breakdown and reasons. Missing metrics must be treated as zero or explicitly marked unavailable; do not silently infer them.

## Deployment gates

This migration and pure TypeScript logic do not, by themselves, create a working production marketplace. Before enabling the routes:

- Configure a managed PostgreSQL database and run the migration with a migration runner.
- Add authenticated server-side database access and transaction boundaries.
- Implement wallet signature challenge/nonce verification.
- Implement quorum validation and append-only reputation award/reversal transactions.
- Implement audit writes and role checks.
- Connect the real queue and workers; persist heartbeats.
- Add tests for duplicate proofs, duplicate votes, self-validation, quorum, reputation reversal, settlement idempotency and stale worker detection.
- Run install, lint, typecheck, tests and production build; generate and commit the package-manager lockfile.

No live earnings, payments, worker health or production readiness should be claimed until those gates pass with real evidence.
