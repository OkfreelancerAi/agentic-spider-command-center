import { NextResponse } from "next/server";
import { BASE_CHAIN_ID, DEFAULT_ADDRESSES, SOLANA_CLUSTER, spiderAllowedHosts } from "@/lib/addresses";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({
    payout: DEFAULT_ADDRESSES,
    baseChainId: BASE_CHAIN_ID,
    solanaCluster: SOLANA_CLUSTER,
    spiderAllowedHosts: spiderAllowedHosts(),
    livePayments: false,
    note: "Payout addresses are public receive-only destinations. They are not a connected wallet.",
  });
}
