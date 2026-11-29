/**
 * Public payout destinations. These are receive-only identifiers.
 * They are never treated as a connected wallet and this module holds no keys.
 */
const FALLBACK_EVM = "0x1FcEd4cdd432F6EC61249D94B959e0E74FE5577a";
const FALLBACK_SOL = "CG9DVW1yaBd6BeMjcJAzyTgCaY2nvp7oynW711BQUZoz";

export const DEFAULT_ADDRESSES = {
  base: process.env.NEXT_PUBLIC_DEFAULT_EVM_ADDRESS || FALLBACK_EVM,
  solana: process.env.NEXT_PUBLIC_DEFAULT_SOLANA_ADDRESS || FALLBACK_SOL,
} as const;

export const BASE_CHAIN_ID = Number(process.env.BASE_CHAIN_ID || 8453);
export const BASE_RPC_URL = process.env.BASE_RPC_URL || "https://mainnet.base.org";
export const SOLANA_CLUSTER = process.env.SOLANA_CLUSTER || "mainnet-beta";
export const SOLANA_RPC_URL = process.env.SOLANA_RPC_URL || "https://api.mainnet.solana.com";

export function spiderAllowedHosts(): string[] {
  return (process.env.SPIDER_ALLOWED_HOSTS || "")
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);
}
