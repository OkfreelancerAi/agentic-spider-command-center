BEGIN;

-- Worker-side idempotency ledger. A worker key is permanently bound to one request hash.
CREATE TABLE IF NOT EXISTS x402_worker_executions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key TEXT NOT NULL UNIQUE,
  request_hash TEXT NOT NULL,
  payment_id UUID NOT NULL REFERENCES x402_payments(id),
  job_id UUID NOT NULL REFERENCES x402_agent_jobs(id),
  status TEXT NOT NULL CHECK (status IN ('running','completed','failed')),
  result JSONB,
  error_code TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS x402_worker_executions_status_idx
  ON x402_worker_executions(status, updated_at);

COMMIT;
