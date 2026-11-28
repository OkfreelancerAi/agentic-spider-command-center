/**
 * Client helpers for Otto x402 (proxied through /api/otto).
 * The connected wallet is reported for the job record. This client never signs.
 */

export type WalletContext = {
  chain?: "base" | "solana" | null;
  walletAddress?: string | null;
};

export type MetaResult = {
  otto_verified: unknown[];
  open_bazaar_candidates: unknown[];
  applied_constraints?: unknown;
  raw: unknown;
  live?: boolean;
  paymentReceipt?: string | null;
  job?: unknown;
};

export type FullAutoResult = {
  data: unknown;
  receipt?: unknown;
  callId?: string;
  raw: unknown;
  live?: boolean;
  paymentReceipt?: string | null;
  job?: unknown;
};

async function postOtto(body: Record<string, unknown>) {
  const res = await fetch("/api/otto", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || res.statusText);
  return json;
}

export async function callMetaIntelligence(
  ask: string,
  priceCapUsd = 0.05,
  wallet?: WalletContext
): Promise<MetaResult> {
  return postOtto({ mode: "meta", ask, priceCapUsd, ...wallet });
}

export async function callFullAuto(
  ask: string,
  priceCapUsd = 0.05,
  wallet?: WalletContext
): Promise<FullAutoResult> {
  return postOtto({ mode: "full-auto", ask, priceCapUsd, ...wallet });
}
