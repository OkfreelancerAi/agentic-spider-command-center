"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type Room = { id: string; title: string; expires_at: string };
type Message = { id: number; display_name: string; body: string; created_at: string };
type ActiveRoom = { roomId: string; title: string; memberToken: string; inviteCode?: string };

export default function CollaborationPage() {
  const [room, setRoom] = useState<ActiveRoom | null>(null);
  const [roomData, setRoomData] = useState<Room | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [displayName, setDisplayName] = useState("");
  const [title, setTitle] = useState("");
  const [roomId, setRoomId] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async (active: ActiveRoom) => {
    const response = await fetch(`/api/collab/rooms/${active.roomId}`, {
      headers: { authorization: `Bearer ${active.memberToken}` }, cache: "no-store",
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load room");
    setRoomData(data.room);
    setMessages(data.messages);
  }, []);

  useEffect(() => {
    const saved = sessionStorage.getItem("agentic-spider-collab-room");
    if (!saved) return;
    try {
      const active = JSON.parse(saved) as ActiveRoom;
      if (active.roomId && active.memberToken) {
        setRoom(active);
        void refresh(active).catch((error) => setNotice(error.message));
      }
    } catch { sessionStorage.removeItem("agentic-spider-collab-room"); }
  }, [refresh]);

  useEffect(() => {
    if (!room) return;
    const timer = window.setInterval(() => { void refresh(room).catch((error) => setNotice(error.message)); }, 5000);
    return () => window.clearInterval(timer);
  }, [room, refresh]);

  async function submit(action: "create" | "join", event: FormEvent) {
    event.preventDefault();
    setBusy(true); setNotice("");
    try {
      const response = await fetch("/api/collab/rooms", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify(action === "create"
          ? { action, title, displayName }
          : { action, roomId, inviteCode, displayName }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Collaboration request failed");
      const active: ActiveRoom = { roomId: data.roomId, title: data.title, memberToken: data.memberToken, inviteCode: data.inviteCode };
      sessionStorage.setItem("agentic-spider-collab-room", JSON.stringify(active));
      setRoom(active); setRoomId(active.roomId); setInviteCode("");
      await refresh(active);
      if (data.inviteCode) setNotice(`Room created. Copy the invite code now: ${data.inviteCode}`);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Request failed"); }
    finally { setBusy(false); }
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!room || !message.trim()) return;
    setBusy(true); setNotice("");
    try {
      const response = await fetch(`/api/collab/rooms/${room.roomId}`, {
        method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${room.memberToken}` },
        body: JSON.stringify({ body: message }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not send message");
      setMessages((items) => [...items, data.message].slice(-100)); setMessage("");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Message failed"); }
    finally { setBusy(false); }
  }

  function leave() {
    sessionStorage.removeItem("agentic-spider-collab-room");
    setRoom(null); setRoomData(null); setMessages([]); setNotice("Left this room on this device. The invite remains valid until expiry.");
  }

  return <main className="mx-auto min-h-screen w-full max-w-3xl space-y-6 p-6 text-zinc-100">
    <header><a className="text-sm text-cyan-300 underline" href="/">← Command Center</a><h1 className="mt-3 text-3xl font-semibold">Collaboration rooms</h1><p className="mt-2 text-sm text-zinc-400">Share a short-lived invite with teammates. Room access is bearer-token based; never post invite codes publicly.</p></header>
    {!room ? <div className="grid gap-5 md:grid-cols-2">
      <form onSubmit={(event) => void submit("create", event)} className="space-y-3 rounded-xl border border-zinc-700 p-4">
        <h2 className="font-semibold">Create a room</h2>
        <input aria-label="Your name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Your display name" maxLength={40} className="w-full rounded bg-black/30 p-2" />
        <input aria-label="Room title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Mission title" maxLength={80} className="w-full rounded bg-black/30 p-2" />
        <button disabled={busy} className="rounded bg-cyan-700 px-4 py-2 disabled:opacity-50">Create room</button>
      </form>
      <form onSubmit={(event) => void submit("join", event)} className="space-y-3 rounded-xl border border-zinc-700 p-4">
        <h2 className="font-semibold">Join with an invite</h2>
        <input aria-label="Your name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Your display name" maxLength={40} className="w-full rounded bg-black/30 p-2" />
        <input aria-label="Room ID" value={roomId} onChange={(e) => setRoomId(e.target.value)} placeholder="Room ID" className="w-full rounded bg-black/30 p-2" />
        <input aria-label="Invite code" value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} placeholder="Secret invite code" className="w-full rounded bg-black/30 p-2" />
        <button disabled={busy} className="rounded border border-zinc-600 px-4 py-2 disabled:opacity-50">Join room</button>
      </form>
    </div> : <section className="space-y-4 rounded-xl border border-zinc-700 p-4">
      <div className="flex items-start justify-between gap-3"><div><h2 className="text-xl font-semibold">{roomData?.title || room.title}</h2><p className="break-all text-xs text-zinc-500">Room ID: {room.roomId}</p><p className="text-xs text-zinc-500">Expires: {roomData ? new Date(roomData.expires_at).toLocaleString() : "loading"}</p></div><button onClick={leave} className="text-sm text-rose-300 underline">Leave</button></div>
      {room.inviteCode && <div className="break-all rounded bg-amber-950/50 p-3 text-sm">Invite code (copy and share privately; shown only once): <strong>{room.inviteCode}</strong></div>}
      <div aria-live="polite" className="max-h-[55vh] min-h-48 space-y-3 overflow-auto rounded bg-black/30 p-3">{messages.map((item) => <article key={item.id}><p className="text-xs text-cyan-300">{item.display_name} · {new Date(item.created_at).toLocaleTimeString()}</p><p className="whitespace-pre-wrap break-words text-sm">{item.body}</p></article>)}</div>
      <form onSubmit={(event) => void send(event)} className="flex gap-2"><input value={message} onChange={(e) => setMessage(e.target.value)} maxLength={2000} placeholder="Share an update…" className="min-w-0 flex-1 rounded bg-black/30 p-2" /><button disabled={busy || !message.trim()} className="rounded bg-cyan-700 px-4 disabled:opacity-50">Send</button></form>
    </section>}
    {notice && <p role="status" className="break-words rounded bg-zinc-800 p-3 text-sm">{notice}</p>}
    <p className="text-xs text-zinc-500">Messages and room data are stored on the configured database. Rooms expire after seven days. Do not share sensitive information or wallet secrets.</p>
  </main>;
}
