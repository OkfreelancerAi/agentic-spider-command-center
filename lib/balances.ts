import { createPublicClient, formatUnits, http, isAddress } from "viem";
import { base } from "viem/chains";
import { BASE_RPC_URL, SOLANA_RPC_URL } from "./addresses";

export const baseClient = createPublicClient({
  chain: base,
  transport: http(BASE_RPC_URL),
});

const SOLANA_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function isEvmAddress(value: string): value is `0x${string}` {
  return isAddress(value);
}

export function isSolanaAddress(value: string): boolean {
  return SOLANA_ADDRESS.test(value);
}

export async function getBaseEthBalance(address: `0x${string}`): Promise<string> {
  const wei = await baseClient.getBalance({ address });
  return formatUnits(wei, 18);
}

/** Lamports → SOL. Same conversion as @solana/kit `lamportsToSol`. */
export function lamportsToSol(lamports: bigint | number): string {
  const value = typeof lamports === "bigint" ? lamports : BigInt(lamports);
  const scale = BigInt("1000000000");
  const whole = value / scale;
  const frac = (value % scale).toString().padStart(9, "0").replace(/0+$/, "");
  return frac ? `${whole.toString()}.${frac}` : whole.toString();
}

export async function getSolBalance(wallet: string): Promise<string> {
  const res = await fetch(SOLANA_RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getBalance",
      params: [wallet, { commitment: "confirmed" }],
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Solana RPC HTTP ${res.status}`);
  const json = (await res.json()) as {
    result?: { value?: number | string };
    error?: { message?: string };
  };
  if (json.error) throw new Error(json.error.message || "Solana RPC error");
  if (json.result?.value === undefined) throw new Error("Solana RPC returned no balance");
  return lamportsToSol(BigInt(json.result.value));
}
