BEGIN;

CREATE TABLE IF NOT EXISTS x402_job_costs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id UUID NOT NULL REFERENCES x402_payments(id),
  cost_type TEXT NOT NULL CHECK (cost_type IN ('facilitator','network_fee','worker_api','agent_inference','other')),
  amount_usdc_atomic NUMERIC(78,0) NOT NULL CHECK (amount_usdc_atomic >= 0),
  evidence_source TEXT NOT NULL,
  evidence_reference TEXT NOT NULL,
  conversion_note TEXT,
  verified_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(payment_id, cost_type, evidence_reference)
);

CREATE INDEX IF NOT EXISTS x402_job_costs_payment_idx ON x402_job_costs(payment_id);

CREATE OR REPLACE VIEW x402_job_profitability AS
SELECT
  p.id AS payment_id,
  p.transaction_hash,
  p.amount_atomic AS gross_usdc_atomic,
  COALESCE(SUM(c.amount_usdc_atomic), 0)::numeric(78,0) AS recorded_cost_usdc_atomic,
  (p.amount_atomic - COALESCE(SUM(c.amount_usdc_atomic), 0))::numeric(78,0) AS net_usdc_atomic,
  COUNT(c.id)::integer AS cost_evidence_count,
  BOOL_AND(c.verified_at IS NOT NULL) FILTER (WHERE c.id IS NOT NULL) AS cost_evidence_verified,
  (p.status = 'completed' AND COUNT(c.id) > 0) AS has_profitability_evidence
FROM x402_payments p
LEFT JOIN x402_job_costs c ON c.payment_id = p.id
WHERE p.status = 'completed' AND p.receipt_verified_at IS NOT NULL
GROUP BY p.id;

COMMIT;
