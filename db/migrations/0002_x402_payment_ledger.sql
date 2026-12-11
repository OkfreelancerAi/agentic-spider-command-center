BEGIN;
CREATE TABLE IF NOT EXISTS x402_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key TEXT NOT NULL UNIQUE,
  request_hash TEXT NOT NULL,
  network TEXT NOT NULL CHECK (network = 'eip155:8453'),
  chain_id BIGINT NOT NULL CHECK (chain_id = 8453),
  asset_address TEXT NOT NULL,
  recipient_address TEXT NOT NULL,
  amount_atomic NUMERIC(78,0) NOT NULL CHECK (amount_atomic > 0),
  payer_address TEXT,
  authorization_nonce TEXT NOT NULL,
  facilitator_payment_id TEXT UNIQUE,
  transaction_hash TEXT UNIQUE,
  block_number BIGINT,
  status TEXT NOT NULL CHECK (status IN ('pending','verified','settled','executing','completed','failed')),
  facilitator_result JSONB,
  receipt_verified_at TIMESTAMPTZ,
  execution_started_at TIMESTAMPTZ,
  execution_completed_at TIMESTAMPTZ,
  execution_result JSONB,
  failure_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(network, payer_address, authorization_nonce)
);
CREATE INDEX IF NOT EXISTS x402_payments_status_created_idx ON x402_payments(status, created_at);
CREATE TABLE IF NOT EXISTS x402_payment_events (
  id BIGSERIAL PRIMARY KEY,
  payment_id UUID NOT NULL REFERENCES x402_payments(id),
  event_type TEXT NOT NULL,
  event_key TEXT NOT NULL UNIQUE,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS x402_agent_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id UUID NOT NULL UNIQUE REFERENCES x402_payments(id),
  idempotency_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK (status IN ('queued','running','completed','failed')),
  result JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMIT;
