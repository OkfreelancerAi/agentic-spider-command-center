import { NextRequest, NextResponse } from "next/server";
import { createChallenge, settleAndExecute } from "@/lib/x402/payment-gate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRICE_ATOMIC = process.env.X402_AGENT_JOB_PRICE_USDC_ATOMIC || "10000"; // $0.01 USDC

export async function POST(request: NextRequest) {
  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 }); }
  if (!body || typeof body !== "object" || typeof (body as any).ask !== "string") {
    return NextResponse.json({ error: "ask is required" }, { status: 400 });
  }
  const ask = (body as any).ask.trim();
  if (!ask || ask.length > 2000) return NextResponse.json({ error: "ask must be 1–2000 characters" }, { status: 400 });

  const resource = new URL(request.url).toString();
  const description = "MatrixBeater paid agent job";
  if (!request.headers.get("PAYMENT-SIGNATURE") && !request.headers.get("X-PAYMENT")) {
    try {
      const challenge = await createChallenge({ amountAtomic: PRICE_ATOMIC, resource, description });
      const encoded = Buffer.from(JSON.stringify(challenge)).toString("base64");
      return new NextResponse(JSON.stringify(challenge), {
        status: 402,
        headers: { "content-type": "application/json", "PAYMENT-REQUIRED": encoded, "cache-control": "no-store" },
      });
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : "PAYMENT_CONFIGURATION_ERROR" }, { status: 503 });
    }
  }

  const idempotencyKey = request.headers.get("Idempotency-Key") || "";
  try {
    const result = await settleAndExecute(request, {
      idempotencyKey,
      amountAtomic: PRICE_ATOMIC,
      resource,
      description,
      job: { type: "matrixbeater-agent-job", ask },
    });
    const paymentResponse = Buffer.from(JSON.stringify({ success: true, transaction: result.transactionHash, network: "eip155:8453", payer: result.receipt?.payer ?? null, jobStatus: result.status })).toString("base64");
    return NextResponse.json({ ok: true, ...result }, { status: result.replay ? 200 : 202, headers: { "cache-control": "no-store", "PAYMENT-RESPONSE": paymentResponse } });
  } catch (error) {
    const code = error instanceof Error ? error.message : "PAYMENT_PROCESSING_FAILED";
    const status = code === "PAYMENT_SIGNATURE_REQUIRED" ? 402 :
      code.includes("NOT_CONFIGURED") ? 503 :
      code.startsWith("INVALID_") || code.includes("MISMATCH") || code.includes("REJECTED") || code.includes("NOT_VALID") ? 400 :
      409;
    return NextResponse.json({ ok: false, error: code }, { status, headers: { "cache-control": "no-store" } });
  }
}
