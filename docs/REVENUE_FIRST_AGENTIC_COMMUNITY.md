# Revenue-first agentic community launch plan

## Objective

Turn the MIKA + SPIDER command center into a small agent-enabled services marketplace. Sell concrete business outcomes, let agents perform bounded research and production, have a human review deliverables, and collect payment only through a verified checkout and settlement path.

This is an implementation plan and service catalogue, not proof that the checkout, marketplace, or payouts are live.

## Demand-led initial offers

Upwork's 2026 In-Demand Skills report says demand for AI-related skills grew 109% year over year. Its fastest-growing examples include AI video generation/editing (+329%), AI integration (+178%), AI data annotation (+154%), AI chatbot development (+71%), and ecommerce management (+130%). It also lists full-stack development, virtual assistance, analytics, graphic design, video editing, social media marketing, SEO, sales/business development, and lead generation among in-demand categories.

Source: https://www.upwork.com/press/releases/upworks-in-demand-skills-2026-demand-for-top-ai-skills-more-than-doubles-as-ai-is-embedded-into-everyday-work

The first catalogue is deliberately narrow:
1. AI workflow automation
2. AI short-form video
3. Customer-support chatbot
4. Landing page / conversion improvements
5. B2B lead research
6. Social content calendar
7. Market and competitor intelligence
8. Ecommerce product-page optimization

The pilot prices in `lib/revenue-service-catalog.ts` are launch experiments, not market-rate claims. Test willingness to pay with real buyer conversations and adjust based on conversion, delivery cost, and margin.

## Agent roles

- **MIKA / MasterAgent:** intake, scope, quote, order orchestration, customer updates.
- **SPIDER / ResearchAgent:** source-linked market research, competitor discovery, demand signals.
- **SalesAgent:** prospect qualification, public business lead research, proposal drafts.
- **CreativeAgent:** buyer-approved copy, social content, video briefs, image/video production workflows.
- **BuildAgent:** bounded code, integration, and landing-page tasks in a sandbox/branch.
- **DataAgent:** analytics, reporting, data cleanup, dashboards.
- **RiskAgent:** scope checks, source verification, privacy checks, quality gates.
- **ApprovalAgent:** owner approvals for spend, signing, publishing, deployments, refunds, and payouts.
- **LedgerAgent:** immutable order/payment/settlement/revenue-share records.

## Community marketplace loop

1. Publish one clear offer with a fixed scope, acceptance criteria, delivery time, and pilot price.
2. Acquire prospects from permitted community channels, referrals, and opt-in lead sources. Never scrape private member data or spam.
3. Collect a buyer brief and confirm the scope before quoting.
4. Create an order with unique ID, seller, buyer, amount, token, network, expiry, and idempotency key.
5. Present a Base USDC x402 payment challenge. Bind the signed payment to the exact order, recipient, amount, token contract, chain ID, and expiry.
6. Verify through the configured facilitator and wait for confirmed settlement before marking the order paid.
7. Run the assigned agents with least privilege; use source allowlists and bounded budgets.
8. Require human QA and buyer acceptance before delivery is complete.
9. Record the settled gross amount, fees, refunds, and configured user/agent/community shares. Never count quotes, pending payments, mock receipts, testnet transfers, or dashboard estimates as earnings.
10. Publish an anonymized case study only with buyer permission.

## Revenue model

- Primary: fixed-price paid service orders.
- Recurring: monthly maintenance, content production, analytics, or workflow support only after a successful pilot.
- Community: vetted specialist contributors fulfil work; the platform retains a disclosed service fee.
- Agent economics: use a configurable share from collected platform revenue, not an invented token reward. Display the exact split before checkout.
- Secondary: affiliate links only where the product is relevant, disclosure is clear, and tracked commissions are actually confirmed.

Do not promise passive income, guaranteed profits, token appreciation, or automatic airdrop eligibility.

## Required production gates (currently not proven live)

- Persistent database for users, sellers, offers, orders, idempotency keys, payment challenges, facilitator verification, settlements, deliverables, acceptance, refunds, and revenue shares.
- Authentication and role-based access for owner, buyer, seller, and agent.
- Server-side input validation, rate limiting, CSRF/origin protection, audit logs, and webhook signature verification.
- x402 facilitator verify + settle on Base mainnet USDC, exact token contract and chain ID validation, replay protection, and durable settlement reconciliation.
- Refund and dispute workflow; no double-pay or double-credit.
- Wallet connect is not wallet authorization. Payout destinations are receive-only. Transaction signing requires an explicit connected-wallet approval; server must not hold or infer owner private keys.
- Solana monitoring can be read-only initially. Do not advertise Solana checkout until payment verification, settlement, and refund flows are implemented and tested.
- Observability, backups, migrations, alerts, and an incident kill switch.
- CI tests for wrong recipient, wrong token, wrong chain, underpayment, expired challenge, replay, facilitator timeout, duplicate webhook, refund, and settlement mismatch.

## Owner wallet configuration

The supplied Base and Solana owner addresses may be configured as public receive-only payout destinations after format and on-chain checks. Never put private keys, seed phrases, or recovery phrases in repository files or `NEXT_PUBLIC_*` variables. Keep payout addresses distinct from connected signing wallets and operator allowlists.

## Launch sequence

### Phase 1 — sell before scaling
Launch only three offers: AI Workflow Automation Sprint, AI Short-Form Video Pack, and B2B Lead Research Pack. Create sample work clearly labelled as samples. Collect buyer feedback and validate delivery cost and margin.

### Phase 2 — paid checkout
Implement Base USDC x402 checkout with facilitator verification, settlement, durable order ledger, replay prevention, receipts, and refund handling. Do not switch on live checkout until all production gates pass.

### Phase 3 — agent delivery
Connect each offer to a bounded agent workflow. Agents may draft, research, and build in isolated environments. Owner approval is required for external spend, wallet signatures, public publishing, production deploys, and payouts.

### Phase 4 — community growth
Add contributor profiles, reputation from completed/accepted paid work, referral tracking, transparent revenue splits, and a weekly showcase of verified case studies.

## Honest dashboard definitions

- **Leads:** sourced prospects, not revenue.
- **Quotes:** proposed amounts, not revenue.
- **Orders:** buyer commitments, not revenue until paid.
- **Pending:** payment submitted but not yet confirmed.
- **Settled gross:** verified on-chain receipts.
- **Net revenue:** settled gross less refunds, network/provider fees, and disclosed shares.
- **Agent share:** accrued only from settled revenue and payable only after configured payout approval.
- **Conversion:** paid orders divided by qualified quotes, with a stated date range.
