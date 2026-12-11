import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL || "", { max: 3, idle_timeout: 20, connect_timeout: 5 });

export function hashSecret(secret: string) {
  return createHash("sha256").update(secret).digest("hex");
}

export function newSecret() {
  return randomBytes(32).toString("base64url");
}

export function equalHash(actual: string, expected: string) {
  const a = Buffer.from(actual, "hex");
  const b = Buffer.from(expected, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function jsonError(error: string, status: number) {
  return Response.json({ error }, { status, headers: { "cache-control": "no-store" } });
}

export async function readJson(request: Request) {
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 8192) throw new Error("REQUEST_TOO_LARGE");
  const text = await request.text();
  if (text.length > 8192) throw new Error("REQUEST_TOO_LARGE");
  return JSON.parse(text) as Record<string, unknown>;
}

export async function authorizeMember(request: Request, roomId: string) {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token || token.length > 128) return null;
  const rows = await sql`
    SELECT m.id, m.display_name
    FROM collab_members m
    JOIN collab_rooms r ON r.id=m.room_id
    WHERE m.room_id=${roomId} AND m.access_token_hash=${hashSecret(token)}
      AND r.expires_at > now()
    LIMIT 1
  `;
  return rows[0] || null;
}

export { randomUUID, sql };
