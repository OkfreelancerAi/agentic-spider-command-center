BEGIN;

-- Durable dispatch metadata. Expired running jobs are marked UNKNOWN, never blindly re-run.
ALTER TABLE x402_agent_jobs
  ADD COLUMN IF NOT EXISTS job_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS attempt_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS lease_owner TEXT,
  ADD COLUMN IF NOT EXISTS lease_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS dispatch_started_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_error_code TEXT,
  ADD COLUMN IF NOT EXISTS worker_receipt JSONB;

ALTER TABLE x402_agent_jobs DROP CONSTRAINT IF EXISTS x402_agent_jobs_status_check;
ALTER TABLE x402_agent_jobs ADD CONSTRAINT x402_agent_jobs_status_check
  CHECK (status IN ('queued','running','unknown','completed','failed'));

ALTER TABLE x402_payments DROP CONSTRAINT IF EXISTS x402_payments_status_check;
ALTER TABLE x402_payments ADD CONSTRAINT x402_payments_status_check
  CHECK (status IN ('pending','verified','settled','executing','reconciling','completed','failed'));

CREATE INDEX IF NOT EXISTS x402_agent_jobs_dispatch_idx
  ON x402_agent_jobs(status, created_at)
  WHERE status = 'queued';

CREATE INDEX IF NOT EXISTS x402_agent_jobs_lease_idx
  ON x402_agent_jobs(status, lease_expires_at)
  WHERE status = 'running';

COMMIT;
