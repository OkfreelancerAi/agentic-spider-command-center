/**
 * Spider-like crawler subagent system.
 * Launches parallel intel gathering tasks and can feed Genius Strategy.
 * Crawl targets are host-allowlisted. The payout address is never used as a signer.
 */

import { spiderAllowedHosts } from "./addresses";

export type SpiderTask = {
  id: string;
  topic: string;
  status: "pending" | "running" | "done" | "error";
  result?: unknown;
  error?: string;
  requiresPayment: boolean;
};

export type SpiderSwarm = {
  id: string;
  topic: string;
  tasks: SpiderTask[];
  createdAt: number;
  chain: "base" | "solana" | null;
  walletAddress: string | null;
  allowedHosts: string[];
};

export function spiderHostAllowed(url: string, allowed = spiderAllowedHosts()): { ok: boolean; reason?: string } {
  let host = "";
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return { ok: false, reason: "Spider refused a non-URL target" };
  }
  if (!allowed.length) {
    return { ok: false, reason: "Outbound crawl is off. Set SPIDER_ALLOWED_HOSTS to authorized domains." };
  }
  const ok = allowed.some((rule) => host === rule || host.endsWith(`.${rule}`));
  return ok ? { ok: true } : { ok: false, reason: `${host} is not in SPIDER_ALLOWED_HOSTS` };
}

export function createSpiderSwarm(
  topic: string,
  ctx?: { chain?: "base" | "solana" | null; walletAddress?: string | null }
): SpiderSwarm {
  const baseTasks = [
    { suffix: "news", prompt: `crypto news and sentiment for ${topic}` },
    { suffix: "alpha", prompt: `token alpha and why is ${topic} moving` },
    { suffix: "security", prompt: `is ${topic} safe to buy honeypot rug pull screen` },
    { suffix: "social", prompt: `KOL sentiment and twitter pulse for ${topic}` },
    { suffix: "defi", prompt: `DeFi yields liquidity and market risk around ${topic}` },
  ];

  return {
    id: `spider-${Date.now()}`,
    topic,
    createdAt: Date.now(),
    chain: ctx?.walletAddress ? ctx.chain ?? null : null,
    walletAddress: ctx?.walletAddress || null,
    allowedHosts: spiderAllowedHosts(),
    tasks: baseTasks.map((t, i) => ({
      id: `task-${i}-${t.suffix}`,
      topic: t.prompt,
      status: "pending" as const,
      requiresPayment: false,
    })),
  };
}

/** Run all spider tasks via Full Auto (or Meta) in parallel. */
export async function runSpiderSwarm(
  swarm: SpiderSwarm,
  runner: (ask: string) => Promise<unknown>,
  onUpdate?: (swarm: SpiderSwarm) => void
): Promise<SpiderSwarm> {
  const updated: SpiderSwarm = {
    ...swarm,
    tasks: swarm.tasks.map((t) => ({ ...t, status: "running" as const })),
  };
  onUpdate?.(updated);

  const results = await Promise.allSettled(
    updated.tasks.map(async (task) => {
      if (task.requiresPayment && !swarm.walletAddress) {
        return {
          id: task.id,
          status: "error" as const,
          error: "Payment task needs a connected wallet. The payout address cannot sign.",
        };
      }
      try {
        const result = await runner(task.topic);
        return { id: task.id, status: "done" as const, result };
      } catch (e: unknown) {
        const message = e instanceof Error ? e.message : String(e);
        return { id: task.id, status: "error" as const, error: message };
      }
    })
  );

  const finalTasks = updated.tasks.map((task, i) => {
    const r = results[i];
    if (r.status === "fulfilled") {
      return { ...task, ...r.value };
    }
    return {
      ...task,
      status: "error" as const,
      error: String(r.reason),
    };
  });

  const final: SpiderSwarm = { ...updated, tasks: finalTasks };
  onUpdate?.(final);
  return final;
}
