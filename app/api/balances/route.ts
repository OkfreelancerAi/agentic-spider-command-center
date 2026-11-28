import { NextRequest, NextResponse } from "next/server";
import { DEFAULT_ADDRESSES } from "@/lib/addresses";
import { getBaseEthBalance, getSolBalance, isEvmAddress, isSolanaAddress } from "@/lib/balances";

export const dynamic = "force-dynamic";

async function safe(fn: () => Promise<string>): Promise<{ balance: string | null; error: string | null }> {
  try {
    return { balance: await fn(), error: null };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Balance lookup failed";
    return { balance: null, error: message };
  }
}

export async function GET(req: NextRequest) {
  const scope = req.nextUrl.searchParams.get("scope");

  if (scope === "payout") {
    const [baseBal, solBal] = await Promise.all([
      safe(() => getBaseEthBalance(DEFAULT_ADDRESSES.base as `0x${string}`)),
      safe(() => getSolBalance(DEFAULT_ADDRESSES.solana)),
    ]);
    return NextResponse.json({
      payout: true,
      connected: false,
      base: {
        address: DEFAULT_ADDRESSES.base,
        symbol: "ETH",
        chainId: 8453,
        ...baseBal,
      },
      solana: {
        address: DEFAULT_ADDRESSES.solana,
        symbol: "SOL",
        cluster: "mainnet-beta",
        ...solBal,
      },
    });
  }

  const chain = req.nextUrl.searchParams.get("chain");
  const address = (req.nextUrl.searchParams.get("address") || "").trim();

  if (chain === "base") {
    if (!isEvmAddress(address)) {
      return NextResponse.json({ error: "Invalid Base address" }, { status: 400 });
    }
    const result = await safe(() => getBaseEthBalance(address));
    return NextResponse.json({ chain, address, symbol: "ETH", role: "queried", ...result });
  }

  if (chain === "solana") {
    if (!isSolanaAddress(address)) {
      return NextResponse.json({ error: "Invalid Solana address" }, { status: 400 });
    }
    const result = await safe(() => getSolBalance(address));
    return NextResponse.json({ chain, address, symbol: "SOL", role: "queried", ...result });
  }

  return NextResponse.json(
    { error: "Use scope=payout or chain=base|solana&address=…" },
    { status: 400 }
  );
}
