-- BTMX Matrix Nexus canonical production schema.
-- PostgreSQL migration. Apply only after a database backup.
-- WORK -> PROOF -> REPUTATION is the canonical contribution chain.
BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet VARCHAR(255) UNIQUE,
  wallet_verified BOOLEAN NOT NULL DEFAULT FALSE,
  wallet_verified_at TIMESTAMPTZ,
  username VARCHAR(255) UNIQUE,
  role VARCHAR(50) NOT NULL DEFAULT 'contributor'
    CHECK (role IN ('customer','contributor','validator','admin','agent')),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((wallet_verified = FALSE) OR (wallet IS NOT NULL AND wallet_verified_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_users_wallet ON users(wallet);

CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  budget NUMERIC(18,2) CHECK (budget IS NULL OR budget >= 0),
  currency VARCHAR(20),
  status VARCHAR(32) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','open','in_progress','completed','cancelled','disputed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_projects_owner_status ON projects(owner_id,status);

CREATE TABLE IF NOT EXISTS tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  difficulty VARCHAR(32) CHECK (difficulty IS NULL OR difficulty IN ('beginner','intermediate','advanced','expert')),
  reputation_required INTEGER NOT NULL DEFAULT 0 CHECK (reputation_required >= 0),
  status VARCHAR(32) NOT NULL DEFAULT 'discovered'
    CHECK (status IN ('discovered','open','assigned','in_progress','proof_submitted','validation','approved','rewarded','archived','cancelled','disputed')),
  required_skills TEXT[] NOT NULL DEFAULT '{}',
  deadline TIMESTAMPTZ,
  estimated_reward NUMERIC(18,2) CHECK (estimated_reward IS NULL OR estimated_reward >= 0),
  currency VARCHAR(20),
  assigned_to UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_tasks_status_created ON tasks(status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(project_id);

CREATE TABLE IF NOT EXISTS proofs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES tasks(id),
  contributor_id UUID NOT NULL REFERENCES users(id),
  proof_hash VARCHAR(64) NOT NULL CHECK (proof_hash ~ '^[a-f0-9]{64}$'),
  evidence_url TEXT,
  evidence_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  status VARCHAR(24) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','approved','rejected','withdrawn')),
  required_validations SMALLINT NOT NULL DEFAULT 3 CHECK (required_validations BETWEEN 1 AND 20),
  idempotency_key VARCHAR(255) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  verified_at TIMESTAMPTZ,
  UNIQUE(task_id, contributor_id)
);
CREATE INDEX IF NOT EXISTS idx_proofs_status_created ON proofs(status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_proofs_task ON proofs(task_id);

CREATE TABLE IF NOT EXISTS proof_validations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  proof_id UUID NOT NULL REFERENCES proofs(id),
  validator_id UUID NOT NULL REFERENCES users(id),
  decision VARCHAR(16) NOT NULL CHECK (decision IN ('approve','reject')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(proof_id,validator_id)
);
CREATE INDEX IF NOT EXISTS idx_proof_validations_proof ON proof_validations(proof_id);

CREATE TABLE IF NOT EXISTS reputation_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  proof_id UUID REFERENCES proofs(id),
  points INTEGER NOT NULL CHECK (points <> 0),
  reason TEXT NOT NULL,
  reversal_of UUID REFERENCES reputation_entries(id),
  idempotency_key VARCHAR(255) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (reversal_of IS NULL OR points < 0)
);
CREATE INDEX IF NOT EXISTS idx_reputation_user_created ON reputation_entries(user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reputation_proof ON reputation_entries(proof_id);

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES users(id),
  entity_type VARCHAR(64) NOT NULL,
  entity_id UUID,
  action VARCHAR(100) NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity_type,entity_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_logs(actor_id,created_at DESC);

CREATE TABLE IF NOT EXISTS agent_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type VARCHAR(100) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','running','succeeded','failed','retrying','dead_letter','cancelled')),
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  result JSONB,
  worker_id VARCHAR(255),
  idempotency_key VARCHAR(255) UNIQUE,
  retry_count INTEGER NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
  last_error TEXT,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  heartbeat_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_agent_jobs_status_created ON agent_jobs(status,created_at);
CREATE INDEX IF NOT EXISTS idx_agent_jobs_worker_heartbeat ON agent_jobs(worker_id,heartbeat_at);

CREATE TABLE IF NOT EXISTS agent_telemetry (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id VARCHAR(128) NOT NULL,
  worker_id VARCHAR(255) NOT NULL,
  status VARCHAR(24) NOT NULL CHECK (status IN ('healthy','active','busy','degraded','error','offline')),
  cpu_percent NUMERIC(5,2) CHECK (cpu_percent IS NULL OR cpu_percent BETWEEN 0 AND 100),
  memory_bytes BIGINT CHECK (memory_bytes IS NULL OR memory_bytes >= 0),
  queue_depth INTEGER CHECK (queue_depth IS NULL OR queue_depth >= 0),
  observed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(agent_id,worker_id)
);
CREATE INDEX IF NOT EXISTS idx_agent_telemetry_observed ON agent_telemetry(observed_at DESC);

CREATE TABLE IF NOT EXISTS revenue_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES tasks(id),
  total_amount NUMERIC(18,2) NOT NULL CHECK (total_amount >= 0),
  currency VARCHAR(20) NOT NULL,
  contributor_amount NUMERIC(18,2) NOT NULL CHECK (contributor_amount >= 0),
  treasury_amount NUMERIC(18,2) NOT NULL CHECK (treasury_amount >= 0),
  validator_amount NUMERIC(18,2) NOT NULL CHECK (validator_amount >= 0),
  status VARCHAR(24) NOT NULL DEFAULT 'recorded'
    CHECK (status IN ('recorded','approved','disputed','cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (contributor_amount + treasury_amount + validator_amount = total_amount)
);
CREATE INDEX IF NOT EXISTS idx_revenue_task ON revenue_records(task_id);

CREATE TABLE IF NOT EXISTS settlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  revenue_record_id UUID NOT NULL REFERENCES revenue_records(id),
  payment_reference VARCHAR(255) UNIQUE,
  network VARCHAR(64),
  asset VARCHAR(64),
  settlement_status VARCHAR(24) NOT NULL DEFAULT 'pending'
    CHECK (settlement_status IN ('pending','submitted','settled','failed','reversed')),
  settled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_settlements_status ON settlements(settlement_status,created_at DESC);

CREATE TABLE IF NOT EXISTS opportunities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source VARCHAR(64) NOT NULL,
  source_ref VARCHAR(512) NOT NULL,
  opportunity_type VARCHAR(64) NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  priority NUMERIC(6,2) NOT NULL DEFAULT 0,
  skills TEXT[] NOT NULL DEFAULT '{}',
  deadline TIMESTAMPTZ,
  estimated_reward NUMERIC(18,2) CHECK (estimated_reward IS NULL OR estimated_reward >= 0),
  currency VARCHAR(20),
  url TEXT,
  discovered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(source,source_ref)
);
CREATE INDEX IF NOT EXISTS idx_opportunities_priority ON opportunities(priority DESC,discovered_at DESC);

-- Aggregate is a projection; reputation_entries remains the source of truth.
CREATE OR REPLACE VIEW user_reputation AS
SELECT u.id AS user_id, COALESCE(SUM(re.points),0)::BIGINT AS reputation_score
FROM users u
LEFT JOIN reputation_entries re ON re.user_id = u.id
GROUP BY u.id;

COMMIT;
