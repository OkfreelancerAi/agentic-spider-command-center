# Distributed agent orchestration reliability

## Runtime contract

This repository is a Next.js application deployed to Vercel. The reliability helpers in `lib/orchestration/reliability.ts` are server-only primitives; Vercel request handlers are not persistent queue workers. Run long-lived workers and schedulers in a separate worker runtime (container/VM/managed worker) connected to the same managed Redis and durable database.

## Redis configuration

Set `REDIS_URL` as a server-only Vercel/worker environment variable. Never prefix it with `NEXT_PUBLIC_`. Use managed Redis with TLS, authentication, backups, network restrictions, and a production namespace.

## Guarantees and limits

- **Distributed lock:** Redis `SET NX EX` lease with a random owner token. Release and renewal are atomic Lua compare-and-act operations, so one worker cannot delete or extend another worker's lease.
- **Idempotency:** stable, scope-bound SHA-256 request keys and atomic Redis claims reduce duplicate work. Redis is a cache/fast guard, not the durable source of truth. Orders and payment attempts must also have a database unique constraint on `(tenant_id, operation, idempotency_key)` and transactionally persist the result.
- **Event dedupe:** source-qualified event IDs are claimed atomically with TTL. For chain logs use chain ID + transaction hash + log index; for social APIs use the provider's immutable post/event ID. Persist processed event IDs in the database for durable replay protection.
- **Heartbeat:** worker keys expire automatically. `listLiveWorkers` uses SCAN rather than blocking Redis with KEYS.
- **Retry:** exponential backoff is 15, 30, 60, 120, 240 seconds, capped at 300 seconds.

## Worker execution pattern

1. Atomically claim the job in the durable database using a status transition / unique execution row.
2. Acquire `job:{jobId}` Redis lease.
3. Start heartbeat and renew the lease before its TTL expires. If renewal fails, stop processing and do not commit side effects.
4. Execute bounded, read-only research or draft work.
5. Persist result and terminal state transactionally; release lease in finally.
6. Retry transient errors with backoff; move exhausted jobs to a durable dead-letter table for operator review.

Redis locks alone do not provide exactly-once execution. Workers can pause past lease expiry, so critical writes need database fencing/version checks and idempotent downstream operations.

## Financial and external side-effect policy

Do not call this reliability layer as authorization to transfer funds. Payment settlement, swaps, publishing, deployments, refunds, and owner-wallet payouts remain separate approval-gated actions. A job idempotency key must be bound to the exact user, order, network, token, amount, recipient, and operation. Never use a generic body hash as the sole authorization or payment replay control.

## Deployment checklist

- [ ] Configure managed Redis and `REDIS_URL` in preview and production.
- [ ] Provision durable SQL storage with unique constraints and migrations.
- [ ] Deploy worker and scheduler as separate persistent processes; do not rely on Vercel serverless functions for continuous polling.
- [ ] Add queue visibility timeout, lease renewal, graceful shutdown, dead-letter recovery, metrics, and alerts.
- [ ] Add integration tests for lock contention, owner-only release, lease expiry/renewal, duplicate idempotency key, duplicate event, Redis outage, worker crash, and database uniqueness.
- [ ] Keep live x402 spending disabled until facilitator verification, settlement reconciliation, and owner approval tests pass.
