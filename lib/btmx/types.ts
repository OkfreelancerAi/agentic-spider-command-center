export const BTMX_POINT_VALUES = {
  RESEARCH: 50,
  BUG_REPORT: 500,
  KNOWLEDGE: 10,
  TASK_COMPLETE: 100,
  AGENT_CONTRIBUTION: 75,
  COMMUNITY_HELP: 10,
} as const;

export type BTMXPointType = keyof typeof BTMX_POINT_VALUES;

export interface BTMXProfile {
  id: string;
  wallet: string | null;
  reputation: number;
  totalBTMX: number;
  completedTasks: number;
  verifiedProofs: number;
}

export interface ProofRecord {
  id: string;
  user: string;
  taskId: string;
  proofHash: string;
  evidenceUrl: string;
  verified: boolean;
  timestamp: number;
}

export interface LeaderboardEntry {
  user: string;
  btmx: number;
  proofs: number;
  reputation: number;
}

export interface AgentTelemetry {
  agentId: string;
  status: "healthy" | "active" | "busy" | "error" | "unknown";
  cpuPercent: number | null;
  queueSize: number | null;
  tasksFinished: number;
  proofsGenerated: number;
  healthScore: number | null;
  observedAt: number;
}

// Points are reputation only: no transfer, redemption, token contract or cash value.
export function awardPoints(type: BTMXPointType): number {
  return BTMX_POINT_VALUES[type];
}
