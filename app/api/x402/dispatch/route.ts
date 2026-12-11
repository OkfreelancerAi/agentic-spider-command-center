import { NextRequest, NextResponse } from "next/server";
import postgres from "postgres";
import { timingSafeEqual, randomUUID } from "node:crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const sql = postgres(process.env.DATABASE_URL || "", { max: 3, idle_timeout: 20, connect_timeout: 5 });

type ClaimedJob = { id: string; payment_id: string; idempotency_key: string; job_payload: unknown; attempt_count: number };

function authorized(request: NextRequest) {
  const expected = process.env.X402_DISPATCH_TOKEN;
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\\s+/i, "") || "";
  if (!expected || !supplied) return false;
  const a = Buffer.from(expected), b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}
function workerEndpoint() {
  const configured = process.env.X402_AGENT_WORKER_URL;
  const vercelHost = process.env.VERCEL_URL?.trim();
  const raw = configured || (vercelHost ? `https://${vercelHost}/api/x402/worker/execute` : "");
  const allow = (process.env.X402_AGENT_WORKER_HOSTS || "").split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
  if (!raw) throw new Error("WORKER_URL_NOT_CONFIGURED");
  const url = new URL(raw);
  const internalHost = !configured && !!vercelHost && url.hostname.toLowerCase() === vercelHost.toLowerCase();
  if (url.protocol !== "https:" || url.username || url.password || (!internalHost && !allow.includes(url.hostname.toLowerCase()))) {
    throw new Error("WORKER_URL_NOT_ALLOWLISTED_HTTPS");
  }
  return url.toString();
}
async function reconcileWorker(workerUrl: string, workerToken: string, claimed: { id: string; payment_id: string; idempotency_key: string }, owner: string) {
  try {
    const statusUrl = new URL(workerUrl);
    statusUrl.searchParams.set("key", claimed.idempotency_key);
    const statusResponse = await fetch(statusUrl, {
      method: "GET",
      headers: { authorization: `Bearer ${workerToken}`, "Idempotency-Key": claimed.idempotency_key },
      signal: AbortSignal.timeout(8_000),
      cache: "no-store",
    });
    if (statusResponse.status === 404) {
      // Worker confirms it has no durable record. Requeue using the SAME key.
      await sql.begin(async tx => {
        await tx`UPDATE x402_agent_jobs SET status='queued', lease_owner=NULL, lease_expires_at=NULL, last_error_code='WORKER_CONFIRMED_NOT_ACCEPTED', updated_at=now() WHERE id=${claimed.id} AND lease_owner=${owner}`;
        await tx`UPDATE x402_payments SET status='settled', failure_code=NULL, updated_at=now() WHERE id=${claimed.payment_id} AND status='reconciling'`;
      });
      return { status: "queued", reconciled: true };
    }
    if (!statusResponse.ok) return null;
    const state = await statusResponse.json();
    if (state.status === "completed" && state.result) {
      await sql.begin(async tx => {
        const updated = await tx`UPDATE x402_agent_jobs SET status='completed', result=${JSON.stringify(state.result)}::jsonb, worker_receipt=${JSON.stringify({ idempotencyKey: claimed.idempotency_key, reconciled: true })}::jsonb, lease_owner=NULL, lease_expires_at=NULL, updated_at=now() WHERE id=${claimed.id} AND lease_owner=${owner} RETURNING payment_id`;
        if (updated.length) await tx`UPDATE x402_payments SET status='completed', execution_result=${JSON.stringify(state.result)}::jsonb, execution_completed_at=now(), failure_code=NULL, updated_at=now() WHERE id=${claimed.payment_id}`;
      });
      return { status: "completed", reconciled: true };
    }
    return { status: "unknown", reconciled: false };
  } catch {
    return null;
  }
}

async function dispatchOne() {
  const workerUrl = workerEndpoint();
  const workerToken = process.env.X402_AGENT_WORKER_TOKEN;
  if (!workerToken) throw new Error("X402_AGENT_WORKER_TOKEN_NOT_CONFIGURED");
  const owner = randomUUID();

  const claimed = await sql.begin(async tx => {
    const rows = await tx`
      WITH candidate AS (
        SELECT id FROM x402_agent_jobs
        WHERE status = 'queued'
        ORDER BY created_at
        FOR UPDATE SKIP LOCKED
        LIMIT 1
      )
      UPDATE x402_agent_jobs j
      SET status = 'running', lease_owner = ${owner},
          lease_expires_at = now() + interval '90 seconds',
          dispatch_started_at = now(), attempt_count = attempt_count + 1,
          updated_at = now()
      FROM candidate c
      WHERE j.id = c.id
      RETURNING j.id, j.payment_id, j.idempotency_key, j.job_payload, j.attempt_count
    `;
    if (!rows.length) return null;
    await tx`UPDATE x402_payments SET status='executing', execution_started_at=COALESCE(execution_started_at, now()), updated_at=now() WHERE id=${rows[0].payment_id} AND status IN ('settled','executing')`;
    return rows[0];
  }) as ClaimedJob | null;
  if (!claimed) return { dispatched: false, reason: "QUEUE_EMPTY" };

  try {
    const response = await fetch(workerUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${workerToken}`,
        "Idempotency-Key": claimed.idempotency_key,
        "X-Payment-Id": claimed.payment_id,
      },
      body: JSON.stringify({ jobId: claimed.id, paymentId: claimed.payment_id, job: claimed.job_payload, idempotencyKey: claimed.idempotency_key }),
      signal: AbortSignal.timeout(60_000),
      cache: "no-store",
    });
    if (!response.ok) {
      const ambiguous = response.status >= 500 || response.status === 408 || response.status === 429;
      if (ambiguous) {
        const reconciled = await reconcileWorker(workerUrl, workerToken, claimed, owner);
        if (reconciled) return { dispatched: true, jobId: claimed.id, ...reconciled };
      }
      await sql.begin(async tx => {
        await tx`UPDATE x402_agent_jobs SET status=${ambiguous ? "unknown" : "failed"}, lease_owner=NULL, lease_expires_at=NULL, last_error_code=${"WORKER_HTTP_" + response.status}, updated_at=now() WHERE id=${claimed.id} AND lease_owner=${owner}`;
        await tx`UPDATE x402_payments SET status=${ambiguous ? "reconciling" : "failed"}, failure_code=${"WORKER_HTTP_" + response.status}, updated_at=now() WHERE id=${claimed.payment_id}`;
      });
      return { dispatched: true, jobId: claimed.id, status: ambiguous ? "unknown" : "failed" };
    }
    const result = await response.json();
    await sql.begin(async tx => {
      const updated = await tx`UPDATE x402_agent_jobs SET status='completed', result=${JSON.stringify(result.result ?? result)}::jsonb, worker_receipt=${JSON.stringify({ idempotencyKey: claimed.idempotency_key, acceptedAt: new Date().toISOString() })}::jsonb, lease_owner=NULL, lease_expires_at=NULL, updated_at=now() WHERE id=${claimed.id} AND status='running' AND lease_owner=${owner} RETURNING payment_id`;
      if (!updated.length) throw new Error("JOB_LEASE_LOST_BEFORE_COMMIT");
      await tx`UPDATE x402_payments SET status='completed', execution_result=${JSON.stringify(result.result ?? result)}::jsonb, execution_completed_at=now(), updated_at=now() WHERE id=${claimed.payment_id}`;
    });
    return { dispatched: true, jobId: claimed.id, status: "completed" };
  } catch (error) {
    const reconciled = await reconcileWorker(workerUrl, workerToken, claimed, owner);
    if (reconciled) return { dispatched: true, jobId: claimed.id, ...reconciled };
    await sql.begin(async tx => {
      await tx`UPDATE x402_agent_jobs SET status='unknown', lease_owner=NULL, lease_expires_at=NULL, last_error_code='WORKER_OUTCOME_UNKNOWN', updated_at=now() WHERE id=${claimed.id} AND lease_owner=${owner}`;
      await tx`UPDATE x402_payments SET status='reconciling', failure_code='WORKER_OUTCOME_UNKNOWN', updated_at=now() WHERE id=${claimed.payment_id}`;
    });
    return { dispatched: true, jobId: claimed.id, status: "unknown", error: error instanceof Error ? error.message : "WORKER_OUTCOME_UNKNOWN" };
  }
}

async function handle(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  try {
    const result = await dispatchOne();
    return NextResponse.json(result, { status: 200, headers: { "cache-control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "DISPATCH_FAILED" }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
export const POST = handle;
export const GET = handle;
