export type WorkStatus =
  | "discovered" | "open" | "assigned" | "in_progress"
  | "proof_submitted" | "validation" | "approved"
  | "rewarded" | "archived" | "cancelled" | "disputed";

export interface Opportunity {
  id: string;
  source: string;
  type: string;
  title: string;
  description: string;
  priority: number;
  skills: string[];
  deadline?: string;
  estimatedReward?: number;
  currency?: string;
  url?: string;
}

export interface AgentJob {
  id: string;
  jobType: string;
  status: "queued" | "running" | "succeeded" | "failed" | "retrying" | "dead_letter" | "cancelled";
  workerId?: string;
  retryCount: number;
  heartbeatAt?: string;
}

export interface AgentWorkerTelemetry {
  agentId: string;
  workerId: string;
  status: "healthy" | "active" | "busy" | "degraded" | "error" | "offline";
  cpuPercent: number | null;
  memoryBytes: number | null;
  queueDepth: number | null;
  observedAt: string;
}

export interface ContributorMatchInput {
  reputation: number;
  completionRate: number;
  validatorTrust: number;
  taskSkillMatch: number;
}

export interface ContributorMatch {
  score: number;
  breakdown: ContributorMatchInput;
  reasons: string[];
}

const clampScore = (value: number): number => {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

/** Deterministic, explainable 35/25/20/20 contributor score. */
export function scoreContributor(input: ContributorMatchInput): ContributorMatch {
  const breakdown = {
    reputation: clampScore(input.reputation),
    completionRate: clampScore(input.completionRate),
    validatorTrust: clampScore(input.validatorTrust),
    taskSkillMatch: clampScore(input.taskSkillMatch),
  };

  const score = Math.round(
    breakdown.reputation * 0.35 +
    breakdown.completionRate * 0.25 +
    breakdown.validatorTrust * 0.20 +
    breakdown.taskSkillMatch * 0.20
  );

  const reasons: string[] = [];
  if (breakdown.reputation >= 80) reasons.push("high verified reputation");
  if (breakdown.completionRate >= 80) reasons.push("strong completion history");
  if (breakdown.validatorTrust >= 80) reasons.push("trusted validation history");
  if (breakdown.taskSkillMatch >= 80) reasons.push("strong match for required skills");
  if (reasons.length === 0) reasons.push("eligible based on the available verified profile data");

  return { score, breakdown, reasons };
}

export function deriveAgentHealth(input: {
  databaseConnected: boolean;
  queueConnected: boolean;
  expectedWorkers: number;
  onlineWorkers: number;
  lastDiscoveryAt: string | null;
  lastValidationAt: string | null;
  now?: number;
  staleAfterMs?: number;
}): "healthy" | "degraded" | "unhealthy" {
  const {
    databaseConnected, queueConnected, expectedWorkers, onlineWorkers,
    lastDiscoveryAt, lastValidationAt,
  } = input;
  const now = input.now ?? Date.now();
  const staleAfterMs = input.staleAfterMs ?? 5 * 60_000;

  if (!databaseConnected || !queueConnected) return "unhealthy";
  if (expectedWorkers > 0 && onlineWorkers === 0) return "unhealthy";

  const discoveryTime = lastDiscoveryAt ? Date.parse(lastDiscoveryAt) : Number.NaN;
  const validationTime = lastValidationAt ? Date.parse(lastValidationAt) : Number.NaN;
  const discoveryStale = !Number.isFinite(discoveryTime) || now - discoveryTime > staleAfterMs;
  const validationStale = !Number.isFinite(validationTime) || now - validationTime > staleAfterMs;
  if (onlineWorkers < expectedWorkers || discoveryStale || validationStale) return "degraded";
  return "healthy";
}
