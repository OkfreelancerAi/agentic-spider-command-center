import "server-only";
import Redis from "ioredis";
import { createHash, randomUUID } from "node:crypto";

const redisUrl = process.env.REDIS_URL;
let client: Redis | null = null;

export function getRedis(): Redis {
  if (!redisUrl) throw new Error("REDIS_URL is required for distributed orchestration");
  if (!client) {
    client = new Redis(redisUrl, {
      maxRetriesPerRequest: 2,
      enableReadyCheck: true,
      lazyConnect: true,
      retryStrategy: (attempt) => Math.min(attempt * 250, 3000),
    });
  }
  return client;
}

const RELEASE_IF_OWNER = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
end
return 0
`;

const RENEW_IF_OWNER = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("expire", KEYS[1], ARGV[2])
end
return 0
`;

export type LockLease = { key: string; owner: string; ttlSeconds: number };

export async function acquireLock(name: string, ttlSeconds = 300): Promise<LockLease | null> {
  if (!Number.isInteger(ttlSeconds) || ttlSeconds < 5 || ttlSeconds > 3600) {
    throw new Error("Lock TTL must be between 5 and 3600 seconds");
  }
  const key = `lock:${name}`;
  const owner = randomUUID();
  const result = await getRedis().set(key, owner, "EX", ttlSeconds, "NX");
  return result === "OK" ? { key, owner, ttlSeconds } : null;
}

export async function releaseLock(lease: LockLease): Promise<boolean> {
  const result = await getRedis().eval(RELEASE_IF_OWNER, 1, lease.key, lease.owner);
  return Number(result) === 1;
}

export async function renewLock(lease: LockLease): Promise<boolean> {
  const result = await getRedis().eval(
    RENEW_IF_OWNER, 1, lease.key, lease.owner, String(lease.ttlSeconds)
  );
  return Number(result) === 1;
}

export async function withDistributedLock<T>(
  name: string,
  work: () => Promise<T>,
  ttlSeconds = 300
): Promise<T | null> {
  const lease = await acquireLock(name, ttlSeconds);
  if (!lease) return null;
  try {
    return await work();
  } finally {
    await releaseLock(lease);
  }
}

/** Stable request hash. Scope keys by tenant/user and operation before storing. */
export function buildIdempotencyKey(scope: string, payload: unknown): string {
  const canonical = stableStringify(payload);
  return createHash("sha256").update(`${scope}:v1:${canonical}`).digest("hex");
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(obj[key])}`).join(",")}}`;
}

/**
 * Atomic Redis idempotency guard. Use a durable DB unique constraint on
 * (scope, key) as the source of truth for payments/orders; this cache is a fast guard.
 */
export async function claimIdempotency(
  scope: string,
  key: string,
  ttlSeconds = 7 * 24 * 60 * 60
): Promise<boolean> {
  const result = await getRedis().set(
    `idem:${scope}:${key}`, "processing", "EX", ttlSeconds, "NX"
  );
  return result === "OK";
}

export async function completeIdempotency(
  scope: string,
  key: string,
  resultHash: string,
  ttlSeconds = 7 * 24 * 60 * 60
): Promise<void> {
  await getRedis().set(`idem:${scope}:${key}`, `done:${resultHash}`, "EX", ttlSeconds);
}

/** Event IDs must include source + network where relevant (e.g. base:chainId:txHash:logIndex). */
export async function claimEvent(
  source: string,
  eventId: string,
  ttlSeconds = 24 * 60 * 60
): Promise<boolean> {
  const digest = createHash("sha256").update(`${source}:${eventId}`).digest("hex");
  return (await getRedis().set(`event:${digest}`, "seen", "EX", ttlSeconds, "NX")) === "OK";
}

export async function heartbeat(workerId: string, ttlSeconds = 30): Promise<void> {
  await getRedis().set(`worker:${workerId}`, new Date().toISOString(), "EX", ttlSeconds);
}

export async function listLiveWorkers(): Promise<string[]> {
  const redis = getRedis();
  const workers: string[] = [];
  let cursor = "0";
  do {
    const [next, keys] = await redis.scan(cursor, "MATCH", "worker:*", "COUNT", 100);
    cursor = next;
    workers.push(...keys.map((key) => key.slice("worker:".length)));
  } while (cursor !== "0");
  return workers;
}

export function retryDelayMs(attempt: number): number {
  if (!Number.isInteger(attempt) || attempt < 1) throw new Error("attempt starts at 1");
  return Math.min(300_000, 15_000 * 2 ** (attempt - 1));
}
