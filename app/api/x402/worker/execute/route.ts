import { NextRequest, NextResponse } from "next/server";
import postgres from "postgres";
import { createHash, timingSafeEqual } from "node:crypto";
import { generateGeniusStrategy } from "@/lib/genius";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const sql = postgres(process.env.DATABASE_URL || "", { max: 4, idle_timeout: 20, connect_timeout: 5 });

function authorized(request: NextRequest) {
  const expected = process.env.X402_AGENT_WORKER_TOKEN;
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\\s+/i, "") || "";
  if (!expected || !supplied) return false;
  const a = Buffer.from(expected), b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}
function digest(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
function response(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });
}

/**
 * Internal first-party worker. The current paid product is a deterministic Genius
 * strategy blueprint, not live web research. It never signs transactions or moves funds.
 * The unique idempotency key and stored result make repeated POSTs return one result.
 */
export async function POST(request: NextRequest) {
  if (!authorized(request)) return response({ error: "UNAUTHORIZED" }, 401);
  let body: any;
  try { body = await request.json(); } catch { return response({ error: "INVALID_JSON" }, 400); }
  const key = request.headers.get("Idempotency-Key") || body?.idempotencyKey || "";
  const ask = body?.job?.ask;
  const paymentId = body?.paymentId;
  const jobId = body?.jobId;
  if (!/^[A-Za-z0-9._:-]{16,200}$/.test(key) || typeof ask !== "string" || !ask.trim() || ask.length > 2000 ||
      typeof paymentId !== "string" || typeof jobId !== "string") {
    return response({ error: "INVALID_WORKER_JOB" }, 400);
  }

  const requestHash = digest({ paymentId, jobId, job: body.job });
  const inserted = await sql`
    INSERT INTO x402_worker_executions
      (idempotency_key, request_hash, payment_id, job_id, status)
    VALUES (${key}, ${requestHash}, ${paymentId}, ${jobId}, 'running')
    ON CONFLICT (idempotency_key) DO NOTHING
    RETURNING id
  `;

  if (!inserted.length) {
    // A replay must match the original payload. Never execute a conflicting payload.
    const existing = await sql`SELECT request_hash, status, result, error_code FROM x402_worker_executions WHERE idempotency_key=${key} LIMIT 1`;
    if (!existing.length) return response({ error: "IDEMPOTENCY_RECORD_NOT_FOUND" }, 503);
    if (existing[0].request_hash !== requestHash) return response({ error: "IDEMPOTENCY_PAYLOAD_CONFLICT" }, 409);
    if (existing[0].status === "completed") return response({ ok: true, replay: true, result: existing[0].result });
    if (existing[0].status === "failed") return response({ error: existing[0].error_code || "WORKER_FAILED" }, 409);

    // Allow a concurrent first request to finish and return its exact stored result.
    for (let i = 0; i < 20; i++) {
      await new Promise(resolve => setTimeout(resolve, 250));
      const current = await sql`SELECT status, result, error_code FROM x402_worker_executions WHERE idempotency_key=${key} LIMIT 1`;
      if (current[0]?.status === "completed") return response({ ok: true, replay: true, result: current[0].result });
      if (current[0]?.status === "failed") return response({ error: current[0].error_code || "WORKER_FAILED" }, 409);
    }
    return response({ error: "WORKER_EXECUTION_STILL_RUNNING", status: "unknown" }, 503);
  }

  try {
    const result = {
      product: "Genius Strategy Blueprint",
      version: "1",
      liveResearch: false,
      evidenceSources: 0,
      limitations: ["No live web crawl or third-party source verification is included in this execution."],
      strategy: generateGeniusStrategy(ask.trim()),
    };
    await sql`
      UPDATE x402_worker_executions
      SET status='completed', result=${JSON.stringify(result)}::jsonb,
          completed_at=now(), updated_at=now()
      WHERE idempotency_key=${key} AND status='running'
    `;
    return response({ ok: true, replay: false, result });
  } catch (error) {
    await sql`
      UPDATE x402_worker_executions
      SET status='failed', error_code='GENIUS_EXECUTION_FAILED', updated_at=now()
      WHERE idempotency_key=${key} AND status='running'
    `;
    return response({ error: "GENIUS_EXECUTION_FAILED" }, 500);
  }
}

export async function GET(request: NextRequest) {
  if (!authorized(request)) return response({ error: "UNAUTHORIZED" }, 401);
  const key = request.nextUrl.searchParams.get("key") || request.headers.get("Idempotency-Key") || "";
  if (!/^[A-Za-z0-9._:-]{16,200}$/.test(key)) return response({ error: "INVALID_IDEMPOTENCY_KEY" }, 400);
  const rows = await sql`
    SELECT idempotency_key, payment_id, job_id, status, result, error_code, started_at, completed_at
    FROM x402_worker_executions WHERE idempotency_key=${key} LIMIT 1
  `;
  if (!rows.length) return response({ status: "not_found" }, 404);
  return response(rows[0]);
}
