export type AgentJob = {
  id: string;
  agentId: string;
  chain: "base" | "solana";
  /** Connected signer. Empty when the job is a public read and nobody has connected. */
  walletAddress: string;
  status: "queued" | "running" | "completed" | "failed";
  input: unknown;
  result?: unknown;
  txHash?: string;
  error?: string;
};

export function createAgentJob(
  partial: Pick<AgentJob, "agentId" | "chain" | "walletAddress" | "input"> &
    Partial<Omit<AgentJob, "id">>
): AgentJob {
  return {
    id: `job-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    status: "queued",
    ...partial,
  };
}
