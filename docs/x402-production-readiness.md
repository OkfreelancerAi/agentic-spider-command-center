# Base x402 launch gates — Agentic Spider Command Center

This document is the release contract for the paid MatrixBeater agent-job route. A green build is not proof of revenue. Production is **not launch-ready** until every P0 gate below has evidence attached to the release.

## Product that customers can buy

Sell one narrow, measurable result first: a paid, bounded research/agent job that returns a structured answer with source URLs, timestamps, confidence, and a short action summary. Do not market a generic "autonomous agent" before the service can consistently deliver that result.

Every job must declare:
- input schema and maximum input size;
- exact deliverable and output schema;
- price in USDC atomic units, chain, token, and recipient;
- execution timeout, retry policy, and refund/support policy;
- data sources used and whether any result is simulated or stale.

The current `/api/x402/agent-job` accepts a free-form `ask`. The first-party worker currently returns a deterministic Genius strategy blueprint; it explicitly marks `liveResearch=false` and zero evidence sources. This is a narrow paid strategy-template product, not verified live research. Add source retrieval, provenance, product-specific schemas and measured service-level limits before marketing it as research.

## P0 — required before accepting production payments

1. **Payment protocol compatibility**
   - Pin the x402 v2 protocol and facilitator contract/version.
   - Confirm the facilitator supports Base mainnet (8453), USDC `0x833589fcd6edb6e08f4c7c32d4f71b54bdA02913`, exact scheme, and EIP-3009 `transferWithAuthorization` upfront flow.
   - Verify request/response field names against the selected facilitator's current official contract. Do not infer success from HTTP 200 alone.
   - Reject malformed signatures, expired/not-yet-valid authorizations, wrong chain/token/recipient/amount, and payer mismatches.

2. **Durable payment state before execution**
   - Reserve the idempotency key and authorization nonce under database uniqueness constraints before any job can be dispatched.
   - Persist payment lifecycle events and the verified Base transaction/receipt. A payment must never be reported as revenue from a challenge, quote, facilitator response, or dashboard counter alone.
   - Reconcile the facilitator settlement response against a successful Base receipt and exactly one matching USDC transfer from the authorized payer to the configured recipient.
   - Handle crashes between facilitator settlement, receipt verification, and database commit. Provide a reconciliation path; do not silently discard a paid-but-unrecorded settlement.

3. **Exactly-once effect, not merely exactly-once HTTP**
   - Use a transactional outbox: commit the settled payment and a queued job together.
   - The payment route reserves the idempotency key and EIP-3009 nonce before facilitator settlement. The settled payment and serialized job payload are committed with one queued outbox row.
   - The authenticated dispatcher claims queued jobs using a row lock with `SKIP LOCKED`, a lease owner, and an attempt counter. Only the lease holder may finalize the row.
   - The worker must store the idempotency key in its own durable store and return the original result for repeats. A network timeout is an *unknown outcome*, not proof that execution failed.
   - The dispatcher queries the worker's authenticated GET status endpoint after ambiguous outcomes. It marks completed work from the durable result, requeues only when the worker authoritatively reports no record (always with the same idempotency key), and otherwise leaves the payment `unknown/reconciling`.
   - Add dead-letter/reconciliation handling and an operator replay tool that cannot bypass settlement checks.

4. **Abuse and operational controls**
   - Apply per-IP, per-payer, and per-key rate limits; cap request size, concurrency, execution time, and daily spend.
   - Validate worker URL against an allowlist/private destination policy to prevent SSRF. Keep worker credentials server-only and rotate them.
   - Restrict CORS, set no-store on payment responses, redact signatures/secrets from logs, and retain an auditable event trail.
   - Add a kill switch that disables new challenges while preserving receipt lookup and reconciliation.
   - Alert on facilitator failures, receipt mismatches, replay conflicts, queue age, worker timeouts, and settlement/ledger divergence.

5. **Financial truth**
   - Report gross settled USDC, refunds, facilitator/network costs, worker/API costs, and net revenue separately. Migration `0004_x402_profitability_ledger.sql` adds evidence-linked cost rows and the `x402_job_profitability` view; only completed jobs with verified receipt and recorded cost evidence appear.
   - Count revenue only after a successful Base receipt is independently verified and matched to the ledger.
   - Keep testnet, mocks, simulations, pending authorizations, and unconfirmed settlements out of production revenue.
   - Publish a read-only receipt page linking transaction hashes to BaseScan and showing amount, timestamp, status, and job ID without exposing customer secrets.

## P1 — prove it is worth paying for

- Run a small, capped pilot with real users and explicit consent; measure completion rate, median latency, repeat purchase rate, refund rate, and net margin per job.
- Compare the result against a free/manual baseline. Improve the deliverable before increasing the price or traffic.
- Provide a sample result, clear pricing, terms, support contact, privacy/data-retention policy, and status page.
- Add customer-visible job states: payment required, settlement verifying, queued, running, completed, failed/reconciling. Never show "completed" before the worker result is durably stored.

## Release evidence checklist

Attach links or machine-readable artifacts for each release:
- [ ] clean dependency install, test suite, TypeScript/build checks;
- [ ] facilitator contract/version and successful Base mainnet integration test;
- [ ] migration applied to a staging database and rollback/backup procedure tested;
- [ ] concurrent duplicate-request test proving one payment record and one worker effect;
- [ ] worker crash/timeout test proving safe recovery with the same idempotency key;
- [ ] wrong chain, token, recipient, amount, payer, signature, nonce, and expiry tests;
- [ ] verified Base transaction hash and matching USDC transfer;
- [ ] load/rate-limit and secret-redaction checks;
- [ ] production environment variable *presence* verified without exposing values;
- [ ] owner-approved production rollout and rollback plan.

## Current implementation boundary

The x402 branch adds a challenge, facilitator calls, Base receipt inspection, a PostgreSQL ledger, and an external worker call. The worker is not implemented by this repository, and its durable idempotency behavior is not proven here. The current synchronous worker call is not a substitute for the transactional-outbox/lease/reconciliation design above. Treat this branch as pre-production until the checklist is satisfied.

## Dispatcher setup
- Set `X402_DISPATCH_TOKEN` to a long random secret.
- Set `X402_AGENT_WORKER_HOSTS` to a comma-separated allowlist of exact HTTPS worker hostnames.
- Invoke `POST /api/x402/dispatch` on a trusted scheduler with `Authorization: Bearer <X402_DISPATCH_TOKEN>`. The endpoint processes at most one queued job per call.
- Do not expose the dispatcher token to browser code. Do not configure a public scheduler until rate limits and operational alerts are active.
- Worker contract: accept `Idempotency-Key`, durably persist the key before side effects, return the same stored result for duplicates, and provide an authenticated status lookup for unknown outcomes. This repo cannot prove a third-party worker honors that contract.

## Cost evidence and profit calculation
Migration `0004_x402_profitability_ledger.sql` adds `x402_job_costs` and `x402_job_profitability`. Cost rows must include a source and reference; non-USDC costs must be converted to USDC atomic units with a documented rate/source in `conversion_note`. The view reports gross, recorded cost, and net USDC-equivalent amounts only for completed jobs with verified settlement receipts. A positive view value is not independently audited profit until every material cost category is entered and its evidence checked.


## First-party worker configuration

The default worker is deployed inside the same Next.js/Vercel project at `/api/x402/worker/execute`. The dispatcher derives its HTTPS URL from Vercel's deployment hostname, so no separately hosted worker URL is required for this first-party mode. External worker overrides still require an exact HTTPS hostname allowlist.

The current worker product is deliberately transparent: it generates a deterministic Genius Strategy Blueprint from the customer's ask. It does not claim live crawling, external evidence, or verified source citations. The worker-side idempotency ledger is introduced by migration `0005_x402_worker_idempotency.sql`.

Run `npm run db:migrate` only after a production-ready PostgreSQL `DATABASE_URL` is configured. The runner records applied migration filenames in `schema_migrations`. Verify the table and migration rows after execution; do not infer migration success from a successful deployment.

Vercel must have server-only Sensitive variables configured for the intended environment: `DATABASE_URL`, `X402_FACILITATOR_URL`, `X402_PAY_TO_BASE`, `X402_AGENT_WORKER_TOKEN`, and `X402_DISPATCH_TOKEN`. `BASE_RPC_URL` may use the public Base RPC default. Do not put any of these in `NEXT_PUBLIC_*` variables. The first-party worker uses Vercel's built-in `VERCEL_URL` and does not require `X402_AGENT_WORKER_URL` or `X402_AGENT_WORKER_HOSTS`.
