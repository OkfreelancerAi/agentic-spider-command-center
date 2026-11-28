import { NextRequest, NextResponse } from "next/server";
import { DEFAULT_ADDRESSES } from "@/lib/addresses";

/**
 * Server-side Otto x402 proxy.
 *
 * The live client is retained for a future authenticated integration.
 * This route never signs with, or sends from, the configured payout addresses.
 * It fails closed whenever a server-side agent key is present.
 * Without a key it returns structured mocks for UI testing.
 */

const BASE = "https://x402.ottoai.services";

function jobRecord(input: {
  agentId: string;
  chain: "base" | "solana" | null;
  walletAddress: string | null;
  ask: string;
  status: "completed" | "failed";
  error?: string;
}) {
  return {
    id: `job-${Date.now().toString(36)}`,
    agentId: input.agentId,
    chain: input.chain || "base",
    walletAddress: input.walletAddress || "",
    status: input.status,
    input: {
      ask: input.ask,
      payout: DEFAULT_ADDRESSES,
      signer: input.walletAddress,
      broadcast: false,
    },
    txHash: null,
    error: input.error,
  };
}

async function liveOttoCall(mode: "meta" | "full-auto", ask: string, priceCapUsd: number) {
  const key = process.env.X402_PRIVATE_KEY;
  if (!key) return null;

  try {
    const { default: axios } = await import("axios");
    const { wrapAxiosWithPaymentFromConfig } = await import("@x402/axios");
    const { ExactEvmScheme } = await import("@x402/evm");
    const { privateKeyToAccount } = await import("viem/accounts");

    const account = privateKeyToAccount(key as `0x${string}`);
    if (account.address.toLowerCase() === DEFAULT_ADDRESSES.base.toLowerCase()) {
      throw new Error("Refusing to spend from the configured Base payout address.");
    }

    const api = wrapAxiosWithPaymentFromConfig(
      axios.create({
        baseURL: BASE,
        timeout: 90_000,
        validateStatus: (s) => s < 500,
      }),
      {
        schemes: [
          {
            network: "eip155:8453",
            client: new ExactEvmScheme(account),
          },
        ],
      }
    );

    if (mode === "meta") {
      const res = await api.post("/meta-intelligence", {
        ask,
        price_cap_usd: priceCapUsd,
        network: "eip155:8453",
      });
      if (res.status !== 200) {
        throw new Error(`Meta failed: ${res.status} ${JSON.stringify(res.data)}`);
      }
      return {
        otto_verified: res.data?.otto_verified ?? [],
        open_bazaar_candidates: res.data?.open_bazaar_candidates ?? [],
        applied_constraints: res.data?.applied_constraints,
        raw: res.data,
        paymentReceipt: res.headers?.["x-payment-receipt"] ?? null,
        live: true,
      };
    }

    const res = await api.post("/full-auto", {
      ask,
      price_cap_usd: priceCapUsd,
    });
    if (res.status !== 200) {
      throw new Error(`Full Auto failed: ${res.status} ${JSON.stringify(res.data)}`);
    }
    return {
      data: res.data?.data ?? res.data,
      receipt: res.data?.receipt,
      callId: res.data?.call_id ?? res.data?.callId,
      raw: res.data,
      paymentReceipt: res.headers?.["x-payment-receipt"] ?? null,
      live: true,
    };
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Otto live call failed";
    throw new Error(message);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { mode, ask, priceCapUsd = 0.05, walletAddress = null, chain = null, broadcast } = body ?? {};

    if (broadcast) {
      return NextResponse.json(
        {
          error: "The server never broadcasts transactions. A connected wallet must sign. Payout addresses cannot send.",
          code: "SERVER_SEND_DISABLED",
          live: false,
        },
        { status: 403 }
      );
    }

    if (!ask || typeof ask !== "string") {
      return NextResponse.json({ error: "ask is required" }, { status: 400 });
    }
    if (mode !== "meta" && mode !== "full-auto") {
      return NextResponse.json({ error: "unknown mode" }, { status: 400 });
    }

    const parsedCap = Number(priceCapUsd);
    if (!Number.isFinite(parsedCap) || parsedCap <= 0 || parsedCap > 0.05) {
      return NextResponse.json(
        { error: "priceCapUsd must be greater than 0 and no more than 0.05 USD" },
        { status: 400 }
      );
    }
    if (ask.length > 2000) {
      return NextResponse.json({ error: "ask must be 2000 characters or fewer" }, { status: 400 });
    }

    const signer =
      typeof walletAddress === "string" && walletAddress.trim() ? walletAddress.trim() : null;
    const jobChain = chain === "solana" || chain === "base" ? chain : null;

    // Fail closed: this public endpoint has no durable owner-auth or replay store.
    // liveOttoCall is retained for that future path and is intentionally not invoked.
    void liveOttoCall;
    if (process.env.X402_PRIVATE_KEY) {
      return NextResponse.json(
        {
          error:
            "Live micropayments are locked until owner authentication, durable replay protection and settlement reconciliation are implemented.",
          code: "LIVE_PAYMENT_SAFETY_GATE",
          live: false,
          job: jobRecord({
            agentId: mode === "meta" ? "otto-meta" : "otto-full-auto",
            chain: jobChain,
            walletAddress: signer,
            ask,
            status: "failed",
            error: "LIVE_PAYMENT_SAFETY_GATE",
          }),
        },
        { status: 503 }
      );
    }

    if (mode === "meta") {
      return NextResponse.json({
        otto_verified: [
          {
            name: "Crypto News",
            price_usd: 0.001,
            pay_url: "https://x402.ottoai.services/crypto-news",
            source: "otto",
            verification: "verified",
          },
          {
            name: "Token Alpha",
            price_usd: 0.005,
            pay_url: "https://x402.ottoai.services/token-alpha",
            source: "otto",
            verification: "verified",
          },
        ],
        open_bazaar_candidates: [],
        applied_constraints: { price_cap_usd: parsedCap, ask },
        raw: {
          mock: true,
          note: "Mock only. No payment was attempted. Payout addresses were not used as a signer.",
        },
        live: false,
        job: jobRecord({
          agentId: "otto-meta",
          chain: jobChain,
          walletAddress: signer,
          ask,
          status: "completed",
        }),
      });
    }

    return NextResponse.json({
      data: {
        summary: `Full Auto (mock) for: "${ask}"`,
        note: "Mock only. No payment was attempted and no earnings were created.",
        signer: signer,
        timestamp: new Date().toISOString(),
      },
      callId: `mock-${Date.now()}`,
      raw: { mock: true },
      live: false,
      job: jobRecord({
        agentId: "otto-full-auto",
        chain: jobChain,
        walletAddress: signer,
        ask,
        status: "completed",
      }),
    });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
