import "server-only";
import postgres from "postgres";
import { createPublicClient, decodeEventLog, http, parseAbiItem, type Hex } from "viem";
import { base } from "viem/chains";

const USDC_BASE = "0x833589fcd6edb6e08f4c7c32d4f71b54bdA02913" as const;
const TRANSFER = parseAbiItem("event Transfer(address indexed from, address indexed to, uint256 value)");
const NETWORK = "eip155:8453";
const sql = postgres(process.env.DATABASE_URL || "", { max: 5, idle_timeout: 20, connect_timeout: 5 });
const rpc = createPublicClient({ chain: base, transport: http(process.env.BASE_RPC_URL || "https://mainnet.base.org") });

export type PaymentRequirement = {
  scheme: "exact"; network: typeof NETWORK; asset: string; payTo: string;
  amount: string; maxTimeoutSeconds: number; extra?: Record<string, unknown>;
  maxTimeoutSeconds: number; extra?: Record<string, unknown>;
};
export type PaymentPayload = { x402Version: number; resource?: { url?: string; description?: string; mimeType?: string }; accepted: { scheme: string; network: string; asset: string; amount: string; payTo: string; maxTimeoutSeconds?: number; extra?: Record<string, unknown> }; payload: Record<string, unknown> };

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name}_NOT_CONFIGURED`);
  return value;
}
function address(value: string, label: string): `0x${string}` {
  if (!/^0x[0-9a-fA-F]{40}$/.test(value)) throw new Error(`INVALID_${label}`);
  return value as `0x${string}`;
}
function same(a: string, b: string) { return a.toLowerCase() === b.toLowerCase(); }

export function buildBaseRequirement(args: { amountAtomic: string }): PaymentRequirement {
  const payTo = address(required("X402_PAY_TO_BASE"), "PAY_TO");
  if (!/^\d+$/.test(args.amountAtomic) || BigInt(args.amountAtomic) <= 0n) throw new Error("INVALID_AMOUNT");
  return {
    scheme: "exact", network: NETWORK, asset: USDC_BASE, payTo,
    amount: args.amountAtomic, maxTimeoutSeconds: 300,
    extra: { name: "USD Coin", version: "2", assetTransferMethod: "eip3009", paymentFlow: "upfront" },
  };
}

async function facilitator(path: "verify" | "settle", paymentPayload: PaymentPayload, paymentRequirements: PaymentRequirement) {
  const baseUrl = required("X402_FACILITATOR_URL").replace(/\/$/, "");
  const response = await fetch(`${baseUrl}/${path}`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ x402Version: 2, paymentPayload, paymentRequirements }),
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`FACILITATOR_${path.toUpperCase()}_HTTP_${response.status}`);
  const result = await response.json() as Record<string, unknown>;
  if (result.isValid === false || result.success === false) throw new Error(`FACILITATOR_${path.toUpperCase()}_REJECTED`);
  return result;
}

function readPaymentHeader(request: Request, req: PaymentRequirement): PaymentPayload {
  const encoded = request.headers.get("PAYMENT-SIGNATURE") || request.headers.get("X-PAYMENT");
  if (!encoded) throw new Error("PAYMENT_SIGNATURE_REQUIRED");
  let value: unknown;
  try { value = JSON.parse(Buffer.from(encoded, "base64").toString("utf8")); }
  catch { throw new Error("INVALID_PAYMENT_SIGNATURE_HEADER"); }
  if (!value || typeof value !== "object") throw new Error("INVALID_PAYMENT_PAYLOAD");
  return validatePaymentEnvelope(value as PaymentPayload, req);
}

export function validatePaymentEnvelope(p: PaymentPayload, req: PaymentRequirement) {
  if (p.x402Version !== 2 || p.accepted?.scheme !== "exact" || p.accepted?.network !== NETWORK || !p.payload) {
    throw new Error("PAYMENT_NETWORK_OR_SCHEME_MISMATCH");
  }
  if (!same(p.accepted.asset, req.asset) || !same(p.accepted.payTo, req.payTo) || p.accepted.amount !== req.amount) throw new Error("PAYMENT_REQUIREMENTS_MISMATCH");
  if (p.accepted.extra?.assetTransferMethod !== "eip3009" || p.accepted.extra?.paymentFlow !== "upfront") throw new Error("UNSUPPORTED_PAYMENT_FLOW");
  if (!same(p.accepted.asset, req.asset) || !same(p.accepted.payTo, req.payTo) || p.accepted.amount !== req.amount) throw new Error("PAYMENT_REQUIREMENTS_MISMATCH");
  if (p.accepted.extra?.assetTransferMethod !== "eip3009" || p.accepted.extra?.paymentFlow !== "upfront") throw new Error("UNSUPPORTED_PAYMENT_FLOW");
  return p;
}
export function validateAuthorization(payment: PaymentPayload, req: PaymentRequirement) {
  const auth = payment.payload?.authorization as Record<string, unknown> | undefined;
  if (!auth || typeof auth !== "object") throw new Error("PAYMENT_AUTHORIZATION_MISSING");
  if (typeof auth.to !== "string" || !same(auth.to, req.payTo)) throw new Error("PAYMENT_RECIPIENT_MISMATCH");
  if (typeof auth.value !== "string" || !/^\d+$/.test(auth.value) || BigInt(auth.value) !== BigInt(req.amount)) throw new Error("PAYMENT_AMOUNT_MISMATCH");
  if (typeof auth.validBefore !== "string" || !/^\d+$/.test(auth.validBefore) || Number(auth.validBefore) <= Math.floor(Date.now() / 1000)) {
    throw new Error("PAYMENT_AUTHORIZATION_EXPIRED");
  }
  if (auth.validAfter !== undefined && (!/^\d+$/.test(String(auth.validAfter)) || Number(auth.validAfter) > Math.floor(Date.now() / 1000))) {
    throw new Error("PAYMENT_AUTHORIZATION_NOT_YET_VALID");
  }
  if (typeof auth.from !== "string" || !/^0x[0-9a-fA-F]{40}$/.test(auth.from)) throw new Error("PAYMENT_PAYER_INVALID");
  if (typeof auth.nonce !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(auth.nonce)) throw new Error("PAYMENT_NONCE_INVALID");
  return auth.from;
}

export function assertMatchingBaseTransfer(transfers: Array<{ token: string; from: string; to: string; value: string }>, req: PaymentRequirement, payer?: string) {
  const matches = transfers.filter(t => same(t.token, req.asset) && same(t.to, req.payTo) && /^\d+$/.test(t.value) && t.value === req.amount && (!payer || same(t.from, payer)));
  if (matches.length !== 1) throw new Error('BASE_USDC_TRANSFER_MISMATCH');
  return matches[0];
}
async function verifyBaseReceipt(txHash: string, req: PaymentRequirement, payer?: string) {
  if (!/^0x[0-9a-fA-F]{64}$/.test(txHash)) throw new Error("INVALID_SETTLEMENT_TX_HASH");
  const receipt = await rpc.getTransactionReceipt({ hash: txHash as Hex });
  if (receipt.status !== "success") throw new Error("BASE_TRANSACTION_FAILED");
  const currentBlock = await rpc.getBlockNumber();
  if (currentBlock < receipt.blockNumber + 1n) throw new Error("BASE_CONFIRMATIONS_PENDING");
  const transfers = receipt.logs.flatMap((log) => {
    if (!same(log.address, req.asset)) return [];
    try {
      const decoded = decodeEventLog({ abi: [TRANSFER], data: log.data, topics: log.topics });
      if (decoded.eventName !== "Transfer") return [];
      const args = decoded.args as { from: string; to: string; value: bigint };
      return [{ from: args.from, to: args.to, value: args.value.toString() }];
    } catch { return []; }
  });
  const match = assertMatchingBaseTransfer(transfers.map(t => ({ ...t, token: req.asset })), req, payer);
  return { blockNumber: receipt.blockNumber.toString(), payer: match.from, recipient: match.to, amountAtomic: match.value };
}

export async function createChallenge(args: { amountAtomic: string; resource: string; description: string }) {
  const paymentRequirements = buildBaseRequirement(args);
  return { x402Version: 2, resource: { url: args.resource, description: args.description, mimeType: "application/json" }, accepts: [paymentRequirements], error: "PAYMENT_REQUIRED" };
}

/**
 * Payment and execution gate. The ledger transaction commits before the worker is called.
 * Worker must independently enforce Idempotency-Key; a timeout leaves a recoverable job.
 */
export async function settleAndExecute(request: Request, args: {
  idempotencyKey: string; amountAtomic: string; resource: string; description: string; job: Record<string, unknown>;
}) {
  if (!/^[A-Za-z0-9._:-]{16,200}$/.test(args.idempotencyKey)) throw new Error("INVALID_IDEMPOTENCY_KEY");
  const paymentRequirements = buildBaseRequirement(args);
  const paymentPayload = readPaymentHeader(request, paymentRequirements);
  const auth = validateAuthorization(paymentPayload, paymentRequirements);
  const requestHash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(args.job)));
  const hash = Buffer.from(requestHash).toString("hex");
  const existing = await sql`SELECT id, status, transaction_hash, execution_result FROM x402_payments WHERE idempotency_key = ${args.idempotencyKey} LIMIT 1`;
  if (existing.length) {
    const row = existing[0];
    if (row.request_hash !== hash) throw new Error("IDEMPOTENCY_KEY_PAYLOAD_CONFLICT");
    if (row.status === "completed") return { paymentId: row.id, transactionHash: row.transaction_hash, result: row.execution_result, replay: true };
    throw new Error("PAYMENT_OR_JOB_ALREADY_CLAIMED");
  }

  const verified = await facilitator("verify", paymentPayload, paymentRequirements);
  if (verified.isValid !== true || (typeof verified.payer === "string" && !same(verified.payer, auth.from))) throw new Error("FACILITATOR_VERIFY_NOT_VALID");
  const settled = await facilitator("settle", paymentPayload, paymentRequirements);
  if (settled.success !== true) throw new Error("FACILITATOR_SETTLEMENT_NOT_SUCCESSFUL");
  if (settled.network !== NETWORK) throw new Error("FACILITATOR_NETWORK_MISMATCH");
  const txHash = String(settled.transaction || "");
  if (!txHash) throw new Error("FACILITATOR_SETTLEMENT_TX_MISSING");
  const payer = typeof settled.payer === "string" ? settled.payer : auth.from;
  if (!same(payer, auth.from)) throw new Error("FACILITATOR_PAYER_MISMATCH");
  const receipt = await verifyBaseReceipt(txHash, paymentRequirements, payer);

  const payment = await sql.begin(async (tx) => {
    const inserted = await tx`
      INSERT INTO x402_payments
      (idempotency_key, request_hash, network, chain_id, asset_address, recipient_address, amount_atomic,
       payer_address, authorization_nonce, facilitator_payment_id, transaction_hash, block_number, status, facilitator_result, receipt_verified_at)
      VALUES (${args.idempotencyKey}, ${hash}, ${NETWORK}, 8453, ${USDC_BASE}, ${paymentRequirements.payTo},
       ${args.amountAtomic}, ${receipt.payer}, ${auth.nonce}, ${String(settled.paymentId || txHash)}, ${txHash},
       ${receipt.blockNumber}, 'settled', ${JSON.stringify({ verified, settled })}::jsonb, now())
      ON CONFLICT DO NOTHING RETURNING id
    `;
    if (!inserted.length) throw new Error("DUPLICATE_PAYMENT_OR_SETTLEMENT");
    const id = inserted[0].id;
    await tx`INSERT INTO x402_payment_events(payment_id,event_type,event_key,details)
      VALUES (${id}, 'settled', ${`base:8453:${txHash}`}, ${JSON.stringify(receipt)}::jsonb)`;
    await tx`INSERT INTO x402_agent_jobs(payment_id,idempotency_key,status)
      VALUES (${id}, ${args.idempotencyKey}, 'queued')`;
    return id;
  });

  // This line is intentionally after COMMIT. Missing worker configuration leaves a settled,
  // queued job; it never runs the agent before the durable settlement record exists.
  const workerUrl = required("X402_AGENT_WORKER_URL");
  const workerToken = required("X402_AGENT_WORKER_TOKEN");
  await sql`UPDATE x402_payments SET status='executing', execution_started_at=now(), updated_at=now() WHERE id=${payment} AND status='settled'`;
  await sql`UPDATE x402_agent_jobs SET status='running', updated_at=now() WHERE payment_id=${payment} AND status='queued'`;
  try {
    const response = await fetch(workerUrl, {
      method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${workerToken}`, "Idempotency-Key": args.idempotencyKey },
      body: JSON.stringify({ paymentId: payment, job: args.job, settlement: { txHash, ...receipt } }),
      signal: AbortSignal.timeout(60_000), cache: "no-store",
    });
    if (!response.ok) throw new Error(`AGENT_WORKER_HTTP_${response.status}`);
    const result = await response.json();
    await sql.begin(async (tx) => {
      await tx`UPDATE x402_agent_jobs SET status='completed', result=${JSON.stringify(result)}::jsonb, updated_at=now() WHERE payment_id=${payment}`;
      await tx`UPDATE x402_payments SET status='completed', execution_result=${JSON.stringify(result)}::jsonb, execution_completed_at=now(), updated_at=now() WHERE id=${payment}`;
    });
    return { paymentId: payment, transactionHash: txHash, receipt, result, replay: false };
  } catch (error) {
    await sql.begin(async (tx) => {
      await tx`UPDATE x402_agent_jobs SET status='failed', updated_at=now() WHERE payment_id=${payment}`;
      await tx`UPDATE x402_payments SET status='failed', failure_code='AGENT_EXECUTION_FAILED', updated_at=now() WHERE id=${payment}`;
    });
    throw error;
  }
}
