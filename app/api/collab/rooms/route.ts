import { randomUUID, hashSecret, jsonError, newSecret, readJson, sql } from "@/lib/collab/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function cleanName(value: unknown, fallback: string) {
  if (typeof value !== "string") return fallback;
  return value.trim().replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 40) || fallback;
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try { body = await readJson(request); }
  catch { return jsonError("INVALID_OR_OVERSIZED_JSON", 400); }

  if (body.action === "create") {
    const title = cleanName(body.title, "Shared mission").slice(0, 80);
    const displayName = cleanName(body.displayName, "Guest");
    const id = randomUUID();
    const memberId = randomUUID();
    const inviteCode = newSecret();
    const memberToken = newSecret();
    try {
      await sql.begin(async (tx) => {
        await tx`INSERT INTO collab_rooms(id,title,invite_code_hash,expires_at)
          VALUES (${id},${title},${hashSecret(inviteCode)},now() + interval '7 days')`;
        await tx`INSERT INTO collab_members(id,room_id,display_name,access_token_hash)
          VALUES (${memberId},${id},${displayName},${hashSecret(memberToken)})`;
      });
      return Response.json({ roomId: id, title, inviteCode, memberToken, expiresInHours: 168 }, {
        status: 201, headers: { "cache-control": "no-store" },
      });
    } catch {
      return jsonError("COLLAB_DATABASE_UNAVAILABLE", 503);
    }
  }

  if (body.action === "join") {
    const roomId = typeof body.roomId === "string" ? body.roomId : "";
    const inviteCode = typeof body.inviteCode === "string" ? body.inviteCode : "";
    if (!/^[0-9a-f-]{36}$/i.test(roomId) || inviteCode.length < 32 || inviteCode.length > 128) {
      return jsonError("INVALID_ROOM_INVITE", 400);
    }
    const displayName = cleanName(body.displayName, "Guest");
    const rows = await sql`SELECT id,title,invite_code_hash FROM collab_rooms WHERE id=${roomId} AND expires_at > now() LIMIT 1`;
    if (!rows.length || rows[0].invite_code_hash !== hashSecret(inviteCode)) return jsonError("ROOM_NOT_FOUND_OR_INVITE_INVALID", 404);
    const memberToken = newSecret();
    try {
      await sql`INSERT INTO collab_members(id,room_id,display_name,access_token_hash)
        VALUES (${randomUUID()},${roomId},${displayName},${hashSecret(memberToken)})`;
      return Response.json({ roomId, title: rows[0].title, memberToken, expiresInHours: 168 }, {
        headers: { "cache-control": "no-store" },
      });
    } catch {
      return jsonError("COLLAB_DATABASE_UNAVAILABLE", 503);
    }
  }
  return jsonError("ACTION_MUST_BE_CREATE_OR_JOIN", 400);
}
