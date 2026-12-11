import { authorizeMember, jsonError, readJson, sql } from "@/lib/collab/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ roomId: string }> };

async function roomIdFrom(context: Context) {
  const { roomId } = await context.params;
  return /^[0-9a-f-]{36}$/i.test(roomId) ? roomId : null;
}

export async function GET(request: Request, context: Context) {
  const roomId = await roomIdFrom(context);
  if (!roomId) return jsonError("ROOM_NOT_FOUND", 404);
  const member = await authorizeMember(request, roomId);
  if (!member) return jsonError("ROOM_ACCESS_DENIED_OR_EXPIRED", 403);
  const room = await sql`SELECT id,title,expires_at FROM collab_rooms WHERE id=${roomId} LIMIT 1`;
  if (!room.length) return jsonError("ROOM_NOT_FOUND", 404);
  const messages = await sql`
    SELECT m.id, c.display_name, m.body, m.created_at
    FROM collab_messages m JOIN collab_members c ON c.id=m.member_id
    WHERE m.room_id=${roomId}
    ORDER BY m.created_at DESC LIMIT 100
  `;
  return Response.json({ room: room[0], messages: messages.reverse() }, { headers: { "cache-control": "no-store" } });
}

export async function POST(request: Request, context: Context) {
  const roomId = await roomIdFrom(context);
  if (!roomId) return jsonError("ROOM_NOT_FOUND", 404);
  const member = await authorizeMember(request, roomId);
  if (!member) return jsonError("ROOM_ACCESS_DENIED_OR_EXPIRED", 403);
  let body: Record<string, unknown>;
  try { body = await readJson(request); }
  catch { return jsonError("INVALID_OR_OVERSIZED_JSON", 400); }
  const text = typeof body.body === "string" ? body.body.trim() : "";
  if (!text || text.length > 2000) return jsonError("MESSAGE_MUST_BE_1_TO_2000_CHARACTERS", 400);
  try {
    const [message] = await sql`
      INSERT INTO collab_messages(room_id,member_id,body)
      VALUES (${roomId},${member.id},${text})
      RETURNING id,body,created_at
    `;
    return Response.json({ message: { ...message, display_name: member.display_name } }, {
      status: 201, headers: { "cache-control": "no-store" },
    });
  } catch {
    return jsonError("COLLAB_DATABASE_UNAVAILABLE", 503);
  }
}
