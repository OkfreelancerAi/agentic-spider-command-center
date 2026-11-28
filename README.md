# Agentic Spider Command Center

**Agentic intelligence and strategy console**

- **Base payout (receive-only)**: `0x34AcF08d68D85644bf322B7167151F8422f1BafC`
- **Solana payout (receive-only)**: `2jAMeJZH1UeNSgdzdhHgYwAm6286aRqxMCdx52DBw7xo`
- **Operator allowlist**: `0xF4BAaf1D85753A857Aa9C4AeBa877D7864bE48aA`
- **Farcaster**: @badman666
- **X / Twitter**: @okfreelancer
- **GitHub**: OkfreelancerAi

Payout addresses are public identifiers. They are not a connected wallet. The dashboard shows **Connect wallet** until a Base or Solana wallet is actually connected, then it shows that account and its live balance. Base transactions must be signed by the connected wallet. Nothing in this app can send from the payout addresses.

## Features

- Real Base (chain 8453) and Solana wallet connection
- Live ETH and SOL balances from public mainnet RPCs
- Agent jobs record chain, signer, status, and tx hash (none until a wallet signs)
- Spider crawl hosts are a separate allowlist (`SPIDER_ALLOWED_HOSTS`)
- Command bar (`/full-auto`, `/meta`, `/spider`, `/optimize`, `/genius`, `/balance` ...)
- Genius Strategy blueprints
- Live x402 spending stays fail-closed

## Micropayment safety status

The UI includes an indicative Base USDC service menu. It is **not currently chargeable**. The Otto route fails closed whenever a server-side agent key is configured. It also refuses to spend from the Base payout address. Without a key, the route returns clearly marked mock output only. Mock output is not revenue.

## Quick Start

```bash
npm install
cp .env.example .env.local
npm run dev
```

Do not put a private key or seed phrase in `.env.local` or in any `NEXT_PUBLIC_` variable.

## Deploy

Push to `main` → the Vercel project `agentic-spider-command-center` already has the public address and RPC variables. Redeploy after this commit. Never add a private key as `NEXT_PUBLIC_`.

Public Solana RPC is rate-limited and has no SLA. Swap `SOLANA_RPC_URL` for a dedicated provider before production traffic.

## Commands

| Command | Description |
|---------|-------------|
| `/connect` | Connect the Base wallet in this browser |
| `/connect solana` | Connect the Solana wallet adapter |
| `/balance` | Show payout and connected balances |
| `/full-auto <ask>` | Otto Full Auto (mock while payments are locked) |
| `/meta <ask>` | Meta-Intelligence recommendations only |
| `/spider <topic>` | Parallel scout. Uses a signer only if a payment task requires one |
| `/optimize` | Optimize latest intel into an actionable plan |
| `/genius <goal>` | Generate a Genius Strategy blueprint |
| `/collab create` | Create a shared mission room |
| `/collab join <id>` | Join a room |
| `/receipts` | Recent x402 receipts (none while locked) |
| `/cap <usd>` | Set the session spend ceiling |

Built for real on-chain reads. Settlement stays gated.

## Revenue-first agent commerce design

The focused RFC and implementation profile are maintained in:

- [Agentic checkout RFC](rfcs/rfc.agentic_checkout.md)
- [Capability negotiation RFC](rfcs/rfc.capability_negotiation.md)
- [Payment handlers RFC](rfcs/rfc.payment_handlers.md)
- [Seller-backed payment handler RFC](rfcs/rfc.seller_backed_payment_handler.md)
- [Commerce extensions and discounts RFC](rfcs/rfc.extensions.md)
- [Revenue commerce profile](spec/2026-11-18/README.md)
- [Paid research service example](examples/2026-11-18/paid-research-service.md)
- [Revenue model](docs/revenue-model.md)
- [Production release gates](docs/release-gates.md)
- [Changelog](changelog/2026-11-18.md)

These documents define a proposed commercial flow. They do not activate live checkout, payouts, or production revenue. Mock and testnet activity must remain excluded from commercial revenue reporting.
