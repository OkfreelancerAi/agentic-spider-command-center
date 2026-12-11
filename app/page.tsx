"use client";

import { useAccount, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { base } from "wagmi/chains";
import { useState, useRef, useEffect } from "react";
import { isOwner, OWNER_ADDRESS, OWNER_LINKS } from "@/lib/owner";
import { DEFAULT_ADDRESSES } from "@/lib/addresses";
import { callFullAuto, callMetaIntelligence, type WalletContext } from "@/lib/otto";
import { createSpiderSwarm, runSpiderSwarm, type SpiderSwarm } from "@/lib/spider";
import { generateGeniusStrategy, type GeniusStrategy } from "@/lib/genius";
import { createAgentJob, type AgentJob } from "@/lib/jobs";
import { REVENUE_SERVICE_CATALOG } from "@/lib/revenue-service-catalog";
import { useSolanaWallet } from "@/lib/solana-wallet";
import { Terminal, Zap, Bot, Users, Crosshair, Brain, ShieldCheck, Coins, Activity, Wallet } from "lucide-react";
import SignalConstellation from "./components/signal-constellation";
import AgentMatrix from "./components/agent-matrix";

type LogEntry = {
  id: string;
  type: "system" | "user" | "result" | "error";
  text: string;
  data?: unknown;
};

function trimAmount(value: string) {
  const [whole, frac = ""] = value.split(".");
  const short = frac.slice(0, 6).replace(/0+$/, "");
  return short ? `${whole}.${short}` : whole;
}

type BalanceRow = { balance: string | null; error: string | null; symbol: string };

export default function CommandCenter() {
  const { address, isConnected, chainId } = useAccount();
  const { connect, connectors } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();
  const solana = useSolanaWallet();

  const [input, setInput] = useState("");
  const [logs, setLogs] = useState<LogEntry[]>([
    {
      id: "boot",
      type: "system",
      text: `Agentic Spider preview online. Wallet connections are read-only: no transaction signing, token approvals, or transfers. Payout addresses are receive-only. Operator ${OWNER_LINKS.x} · Farcaster ${OWNER_LINKS.farcaster}`,
    },
  ]);
  const [swarm, setSwarm] = useState<SpiderSwarm | null>(null);
  const [strategy, setStrategy] = useState<GeniusStrategy | null>(null);
  const [jobs, setJobs] = useState<AgentJob[]>([]);
  const [priceCap, setPriceCap] = useState(0.05);
  const [busy, setBusy] = useState(false);
  const [payoutBal, setPayoutBal] = useState<{ base: BalanceRow; solana: BalanceRow } | null>(null);
  const [baseBal, setBaseBal] = useState<BalanceRow | null>(null);
  const [solBal, setSolBal] = useState<BalanceRow | null>(null);
  const [allowedHosts, setAllowedHosts] = useState<string[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  const owner = isOwner(address);
  const onBase = chainId === base.id;
  const signer: WalletContext = solana.address
    ? { chain: "solana", walletAddress: solana.address }
    : isConnected && address
      ? { chain: "base", walletAddress: address }
      : { chain: null, walletAddress: null };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/balances?scope=payout")
      .then((r) => r.json())
      .then((json) => {
        if (cancelled) return;
        setPayoutBal({
          base: { balance: json.base?.balance ?? null, error: json.base?.error ?? null, symbol: "ETH" },
          solana: { balance: json.solana?.balance ?? null, error: json.solana?.error ?? null, symbol: "SOL" },
        });
      })
      .catch(() => {
        if (!cancelled) {
          setPayoutBal({
            base: { balance: null, error: "Base RPC unavailable", symbol: "ETH" },
            solana: { balance: null, error: "Solana RPC unavailable", symbol: "SOL" },
          });
        }
      });
    fetch("/api/config")
      .then((r) => r.json())
      .then((json) => {
        if (!cancelled) setAllowedHosts(json.spiderAllowedHosts || []);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isConnected || !address) {
      setBaseBal(null);
      return;
    }
    let cancelled = false;
    setBaseBal(null);
    fetch(`/api/balances?chain=base&address=${address}`)
      .then((r) => r.json())
      .then((json) => {
        if (!cancelled) setBaseBal({ balance: json.balance ?? null, error: json.error ?? null, symbol: "ETH" });
      })
      .catch(() => {
        if (!cancelled) setBaseBal({ balance: null, error: "Balance unavailable", symbol: "ETH" });
      });
    return () => {
      cancelled = true;
    };
  }, [address, isConnected]);

  useEffect(() => {
    if (!solana.address) {
      setSolBal(null);
      return;
    }
    let cancelled = false;
    const wallet = solana.address;
    setSolBal(null);
    fetch(`/api/balances?chain=solana&address=${wallet}`)
      .then((r) => r.json())
      .then((json) => {
        if (!cancelled) setSolBal({ balance: json.balance ?? null, error: json.error ?? null, symbol: "SOL" });
      })
      .catch(() => {
        if (!cancelled) setSolBal({ balance: null, error: "Balance unavailable", symbol: "SOL" });
      });
    return () => {
      cancelled = true;
    };
  }, [solana.address]);

  function addLog(entry: Omit<LogEntry, "id">) {
    setLogs((prev) => [...prev, { ...entry, id: `${Date.now()}-${Math.random()}` }]);
  }

  function fmtBal(row?: BalanceRow | null) {
    if (!row) return "—";
    if (row.balance != null) return `${trimAmount(row.balance)} ${row.symbol}`;
    return row.error ? "unavailable" : "…";
  }

  function trackJob(partial: Pick<AgentJob, "agentId" | "input"> & Partial<AgentJob>) {
    const chain = partial.chain || signer.chain || "base";
    const walletAddress = partial.walletAddress ?? signer.walletAddress ?? "";
    const job = createAgentJob({ ...partial, chain, walletAddress });
    setJobs((prev) => [job, ...prev].slice(0, 16));
    return job.id;
  }

  function patchJob(id: string, patch: Partial<AgentJob>) {
    setJobs((prev) => prev.map((job) => (job.id === id ? { ...job, ...patch } : job)));
  }

  function connectBase() {
    const injected = connectors.find((c) => c.id === "injected") || connectors[0];
    if (!injected) {
      addLog({ type: "error", text: "No Base wallet found in this browser." });
      return;
    }
    connect({ connector: injected });
  }

  async function handleCommand(raw: string) {
    const line = raw.trim();
    if (!line || busy) return;

    addLog({ type: "user", text: line });
    setInput("");

    const [cmd, ...rest] = line.split(/\s+/);
    const arg = rest.join(" ").trim();

    try {
      setBusy(true);

      if (cmd === "/connect") {
        if (arg === "solana" || arg === "sol") {
          try {
            const next = await solana.connect();
            addLog({ type: "system", text: `Solana wallet connected: ${next}` });
          } catch (e: unknown) {
            addLog({ type: "error", text: e instanceof Error ? e.message : String(e) });
          }
          return;
        }
        if (isConnected) {
          addLog({ type: "system", text: `Base already connected: ${address}` });
        } else {
          connectBase();
          addLog({ type: "system", text: "Requesting Base wallet…" });
        }
        return;
      }

      if (cmd === "/disconnect") {
        if (arg === "solana" || arg === "sol") {
          await solana.disconnect();
          addLog({ type: "system", text: "Solana wallet disconnected" });
          return;
        }
        disconnect();
        addLog({ type: "system", text: "Base wallet disconnected" });
        return;
      }

      if (cmd === "/send" || cmd === "/transfer" || cmd === "/pay") {
        if (!signer.walletAddress) {
          addLog({
            type: "error",
            text: "Connect wallet. Payout addresses cannot sign or send funds.",
          });
          trackJob({
            agentId: "payments",
            input: { command: line },
            status: "failed",
            error: "WALLET_REQUIRED",
            walletAddress: "",
          });
          return;
        }
        addLog({
          type: "system",
          text: `A ${signer.chain} transaction would need a signature from ${signer.walletAddress}. Nothing was broadcast.`,
        });
        trackJob({
          agentId: "payments",
          input: { command: line, broadcast: false },
          status: "failed",
          error: "SIGNATURE_REQUIRED_NOT_BROADCAST",
        });
        return;
      }

      if (cmd === "/cap" && arg) {
        const v = parseFloat(arg);
        if (!isNaN(v) && v > 0) {
          setPriceCap(v);
          addLog({ type: "system", text: `Session price cap set to $${v}` });
        }
        return;
      }

      if (cmd === "/full-auto") {
        if (!arg) {
          addLog({ type: "error", text: "Usage: /full-auto <ask>" });
          return;
        }
        addLog({ type: "system", text: `Full Auto → "${arg}" (cap $${priceCap})…` });
        const jobId = trackJob({ agentId: "otto-full-auto", input: { ask: arg }, status: "running" });
        const res = await callFullAuto(arg, priceCap, signer);
        patchJob(jobId, { status: "completed", result: res, txHash: undefined });
        addLog({ type: "result", text: res.live ? "Full Auto (LIVE)" : "Full Auto (mock, no payment)", data: res });
        return;
      }

      if (cmd === "/meta") {
        if (!arg) {
          addLog({ type: "error", text: "Usage: /meta <ask>" });
          return;
        }
        addLog({ type: "system", text: `Meta-Intelligence → "${arg}"...` });
        const jobId = trackJob({ agentId: "otto-meta", input: { ask: arg }, status: "running" });
        const res = await callMetaIntelligence(arg, priceCap, signer);
        patchJob(jobId, { status: "completed", result: res });
        addLog({ type: "result", text: res.live ? "Meta (LIVE)" : "Meta (mock, no payment)", data: res });
        return;
      }

      if (cmd === "/spider") {
        if (!arg) {
          addLog({ type: "error", text: "Usage: /spider <topic>" });
          return;
        }
        const s = createSpiderSwarm(arg, {
          chain: signer.chain,
          walletAddress: signer.walletAddress,
        });
        setSwarm(s);
        const jobId = trackJob({
          agentId: "spider",
          chain: signer.chain || "base",
          walletAddress: signer.walletAddress || "",
          input: { topic: arg, allowedHosts, payment: false },
          status: "running",
        });
        addLog({
          type: "system",
          text: signer.walletAddress
            ? `Spider swarm for "${arg}" on ${signer.chain} signer ${signer.walletAddress}. Public scout — no payment.`
            : `Spider swarm for "${arg}". No wallet connected, so this is a public scout. Payout addresses are not used as a signer.`,
        });

        const finished = await runSpiderSwarm(
          s,
          async (ask) => {
            const r = await callFullAuto(ask, priceCap, signer);
            return r.data ?? r;
          },
          (partial) => setSwarm({ ...partial })
        );

        setSwarm(finished);
        const done = finished.tasks.filter((t) => t.status === "done").length;
        const err = finished.tasks.filter((t) => t.status === "error").length;
        patchJob(jobId, {
          status: err && !done ? "failed" : "completed",
          result: { done, err },
          error: err ? `${err} task(s) failed` : undefined,
        });
        addLog({
          type: "result",
          text: `Spider complete: ${done} ok, ${err} failed`,
          data: finished,
        });
        return;
      }

      if (cmd === "/genius") {
        if (!arg) {
          addLog({ type: "error", text: "Usage: /genius <goal>" });
          return;
        }
        // Fuse with latest spider if available
        const g = generateGeniusStrategy(arg, undefined, swarm);
        setStrategy(g);
        trackJob({
          agentId: "genius",
          input: { goal: arg },
          status: "completed",
          result: { confidence: g.confidence, riskLevel: g.riskLevel },
        });
        addLog({
          type: "result",
          text: swarm
            ? `Genius Strategy (fused with spider ${swarm.id})`
            : "Genius Strategy (no spider yet — run /spider for higher confidence)",
          data: g,
        });
        return;
      }

      if (cmd === "/optimize") {
        addLog({ type: "system", text: "Optimizer: reviewing latest spider + strategy…" });
        if (!swarm && !strategy) {
          addLog({ type: "error", text: "Nothing to optimize — run /spider and /genius first" });
          return;
        }
        if (strategy && swarm) {
          const refreshed = generateGeniusStrategy(strategy.goal, "optimizer pass", swarm);
          setStrategy(refreshed);
          addLog({ type: "result", text: "Strategy re-ranked with spider evidence", data: refreshed });
        } else {
          addLog({
            type: "result",
            text: "Optimization scaffold complete. Provide both spider + genius for full re-rank.",
          });
        }
        return;
      }

      if (cmd === "/collab") {
        if (arg.startsWith("create")) {
          const roomId = `room-${Date.now().toString(36)}`;
          addLog({
            type: "system",
            text: `Collaboration room created: ${roomId} — share this ID to invite agents/humans`,
          });
        } else if (arg.startsWith("join")) {
          const id = arg.replace(/^join\s+/, "");
          addLog({ type: "system", text: `Joined collaboration room: ${id}` });
        } else {
          addLog({ type: "error", text: "Usage: /collab create | /collab join <id>" });
        }
        return;
      }

      if (cmd === "/receipts") {
        addLog({
          type: "system",
          text: "No live receipts. Payments stay locked, and payout addresses never auto-send.",
        });
        return;
      }

      if (cmd === "/balance") {
        addLog({
          type: "system",
          text: `Payout Base ${fmtBal(payoutBal?.base)} · Payout Solana ${fmtBal(payoutBal?.solana)} · Connected Base ${isConnected ? fmtBal(baseBal) : "not connected"} · Connected Solana ${solana.address ? fmtBal(solBal) : "not connected"}`,
        });
        return;
      }

      if (cmd === "/help") {
        addLog({
          type: "system",
          text: "Commands: /connect /connect solana /full-auto /meta /spider /genius /optimize /balance /collab /receipts /cap /help",
        });
        return;
      }

      // Natural language → Full Auto
      addLog({ type: "system", text: `Interpreting as Full Auto: "${line}"` });
      const jobId = trackJob({ agentId: "otto-full-auto", input: { ask: line }, status: "running" });
      const res = await callFullAuto(line, priceCap, signer);
      patchJob(jobId, { status: "completed", result: res });
      addLog({ type: "result", text: res.live ? "Result (LIVE)" : "Result (mock, no payment)", data: res });
    } catch (e: any) {
      addLog({ type: "error", text: e.message || String(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <div role="status" className="border-b border-amber-500/30 bg-amber-950/40 px-4 py-3 text-center text-xs text-amber-100">Security notice: preview mode is read-only. Never enter a seed phrase or private key. This app does not sign transactions, request token approvals, or transfer assets.</div>
      <header className="border-b border-zinc-800 bg-surface/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/20 text-accent">
              <Zap size={18} />
            </div>
            <div>
              <h1 className="text-sm font-semibold tracking-tight">Agentic Spider</h1>
              <p className="text-xs text-muted">Command Center · Genius Strategy</p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs">
            {isConnected ? (
              <>
                <span
                  className={`rounded-full px-2.5 py-1 ${
                    owner ? "bg-emerald-500/15 text-emerald-400" : "bg-zinc-800 text-muted"
                  }`}
                >
                  {owner ? "OPERATOR" : onBase ? "BASE" : "WRONG NETWORK"} · {address?.slice(0, 6)}…{address?.slice(-4)}
                </span>
                {!onBase && (
                  <button
                    onClick={() => switchChain({ chainId: base.id })}
                    className="rounded-md border border-amber-500/40 px-2.5 py-1 text-amber-300 hover:bg-zinc-800"
                  >
                    Switch to Base
                  </button>
                )}
                <button
                  onClick={() => disconnect()}
                  className="rounded-md border border-zinc-700 px-2.5 py-1 hover:bg-zinc-800"
                >
                  Disconnect
                </button>
              </>
            ) : (
              <button
                onClick={connectBase}
                className="rounded-md bg-accent px-3 py-1.5 font-medium text-white hover:bg-accent/90"
              >
                Connect wallet (read-only)
              </button>
            )}
          </div>
        </div>
      </header>

      <section className="relative isolate overflow-hidden border-b border-violet-400/10 bg-[#080a13]">
        <div className="pointer-events-none absolute inset-0 signal-grid opacity-50" />
        <div className="mx-auto grid max-w-6xl items-center gap-5 px-4 py-8 md:grid-cols-[1.1fr_.9fr] md:py-10">
          <div className="relative z-10">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/5 px-3 py-1 text-[10px] font-semibold uppercase tracking-[.22em] text-cyan-200">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-300" />
              MIKA × SPIDER · Agent intelligence network
            </div>
            <h2 className="max-w-2xl text-3xl font-semibold leading-tight tracking-tight text-white md:text-5xl">
              Intelligence that <span className="genius-gradient">moves at machine speed.</span>
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-zinc-400">
              MIKA turns missions into useful work. SPIDER scouts signals, checks sources and feeds the strategy engine.
              Every paid action stays behind explicit limits and verifiable settlement gates.
            </p>
            <div className="mt-5 flex flex-wrap gap-2 text-[11px]">
              <span className="rounded-lg border border-white/10 bg-white/[.04] px-3 py-2 text-zinc-300">01 · Discover</span>
              <span className="rounded-lg border border-white/10 bg-white/[.04] px-3 py-2 text-zinc-300">02 · Verify</span>
              <span className="rounded-lg border border-white/10 bg-white/[.04] px-3 py-2 text-zinc-300">03 · Execute within cap</span>
              <span className="rounded-lg border border-white/10 bg-white/[.04] px-3 py-2 text-zinc-300">04 · Reconcile</span>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-[470px]">
            <SignalConstellation />
            <div className="absolute bottom-3 left-3 rounded-xl border border-cyan-300/20 bg-[#090d18]/90 px-3 py-2 shadow-2xl shadow-cyan-500/10 backdrop-blur">
              <div className="text-[9px] uppercase tracking-[.2em] text-zinc-500">Network mode</div>
              <div className="mt-1 flex items-center gap-2 text-xs font-semibold text-cyan-200"><Activity size={13} /> Bounded agent swarm</div>
            </div>
          </div>
        </div>
      </section>

      <AgentMatrix />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 p-4 md:flex-row">
        <section className="flex flex-1 flex-col rounded-xl border border-zinc-800 bg-surface">
          <div className="flex items-center gap-2 border-b border-zinc-800 px-4 py-2 text-xs text-muted">
            <Terminal size={14} />
            <span>Command Stream</span>
            <span className="ml-auto">{busy ? "working…" : `cap $${priceCap}`}</span>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4 font-mono text-sm">
            {logs.map((l) => (
              <div key={l.id} className="leading-relaxed">
                {l.type === "user" && <span className="text-accent2">› {l.text}</span>}
                {l.type === "system" && <span className="text-muted">{l.text}</span>}
                {l.type === "error" && <span className="text-red-400">! {l.text}</span>}
                {l.type === "result" && (
                  <div>
                    <div className="text-emerald-400">{l.text}</div>
                    {l.data != null && (
                      <pre className="mt-1 max-h-64 overflow-auto rounded-lg bg-black/40 p-3 text-xs text-zinc-300">
                        {JSON.stringify(l.data, null, 2)}
                      </pre>
                    )}
                  </div>
                )}
              </div>
            ))}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleCommand(input);
            }}
            className="border-t border-zinc-800 p-3"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={busy}
              placeholder="/spider bitcoin   then   /genius scale Base yield safely"
              className="command-input w-full rounded-lg border border-zinc-700 bg-black/30 px-4 py-3 text-sm placeholder:text-zinc-600 disabled:opacity-50"
              autoFocus
            />
          </form>
        </section>

        <aside className="flex w-full flex-col gap-4 md:w-80">
          <div className="rounded-xl border border-zinc-800 bg-surface p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-medium">
              <Wallet size={16} className="text-accent2" />
              Session
            </div>
            <div className="space-y-2 text-xs">
              <div className="rounded-lg bg-black/30 p-2">
                <div className="text-muted">Base · chain 8453</div>
                {isConnected && address ? (
                  <>
                    <div className="mt-1 break-all font-mono text-[11px] text-zinc-200">{address}</div>
                    <div className="mt-1 text-accent2">{fmtBal(baseBal)}</div>
                  </>
                ) : (
                  <button onClick={connectBase} className="mt-2 w-full rounded-md bg-accent px-3 py-2 text-sm font-medium text-white">
                    Connect wallet (read-only)
                  </button>
                )}
              </div>
              <div className="rounded-lg bg-black/30 p-2">
                <div className="text-muted">Solana · mainnet-beta</div>
                {solana.address ? (
                  <>
                    <div className="mt-1 break-all font-mono text-[11px] text-zinc-200">{solana.address}</div>
                    <div className="mt-1 text-accent2">{fmtBal(solBal)}</div>
                    <button onClick={() => solana.disconnect()} className="mt-2 text-muted underline">
                      Disconnect
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() =>
                      solana.connect().catch((e: unknown) =>
                        addLog({ type: "error", text: e instanceof Error ? e.message : String(e) })
                      )
                    }
                    className="mt-2 w-full rounded-md border border-zinc-700 px-3 py-2 text-sm hover:bg-zinc-800"
                  >
                    Connect wallet (read-only)
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-surface p-4">
            <div className="mb-1 text-sm font-medium">Payout destinations</div>
            <p className="mb-3 text-[11px] leading-4 text-muted">Receive-only. Not connected. These addresses cannot sign or send.</p>
            <div className="space-y-2 text-xs">
              <div>
                <div className="text-muted">Base</div>
                <div className="break-all font-mono text-[11px]">{DEFAULT_ADDRESSES.base}</div>
                <div>{fmtBal(payoutBal?.base)}</div>
              </div>
              <div>
                <div className="text-muted">Solana</div>
                <div className="break-all font-mono text-[11px]">{DEFAULT_ADDRESSES.solana}</div>
                <div>{fmtBal(payoutBal?.solana)}</div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-surface p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-medium">
              <Activity size={16} className="text-accent2" />
              Agent jobs
            </div>
            {jobs.length === 0 ? (
              <p className="text-xs text-muted">Jobs record the chain and the connected signer. None yet.</p>
            ) : (
              <ul className="space-y-2 text-[11px]">
                {jobs.slice(0, 6).map((job) => (
                  <li key={job.id} className="rounded bg-black/30 px-2 py-1.5">
                    <div className="flex justify-between gap-2">
                      <span>{job.agentId}</span>
                      <span className={job.status === "failed" ? "text-red-400" : "text-emerald-400"}>{job.status}</span>
                    </div>
                    <div className="text-muted">
                      {job.chain}
                      {job.walletAddress ? ` · ${job.walletAddress.slice(0, 4)}…${job.walletAddress.slice(-4)}` : " · no signer"}
                      {job.txHash ? ` · ${job.txHash}` : ""}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-emerald-300/20 bg-surface p-4">
            <div className="mb-1 flex items-center justify-between gap-2">
              <div className="text-sm font-semibold text-white">Community service marketplace</div>
              <span className="rounded-full border border-amber-300/25 bg-amber-300/10 px-2 py-1 text-[9px] font-bold tracking-wider text-amber-200">PILOT CATALOGUE</span>
            </div>
            <p className="mb-3 text-[11px] leading-4 text-muted">Productized offers based on current marketplace demand. Prices are test prices, not guaranteed sales or earnings. Checkout is not enabled.</p>
            <div className="space-y-2">
              {REVENUE_SERVICE_CATALOG.map((service) => (
                <div key={service.id} className="rounded-lg border border-white/10 bg-black/25 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs font-semibold text-zinc-100">{service.title}</div>
                    <div className="shrink-0 font-mono text-xs text-emerald-300">${service.pilotPriceUsd}</div>
                  </div>
                  <p className="mt-1 text-[10px] leading-4 text-zinc-400">{service.buyerProblem}</p>
                  <div className="mt-1 text-[10px] text-zinc-500">Agent: {service.agent} · Target: {service.turnaroundBusinessDays} business days · Human QA</div>
                  <button
                    type="button"
                    onClick={() => setInput(`/genius Draft a customer-ready scope, delivery plan and acceptance checklist for the ${service.title} offer. Do not claim a sale or payment.`)}
                    className="mt-2 rounded-md border border-emerald-300/20 px-2.5 py-1.5 text-[10px] font-medium text-emerald-200 hover:bg-emerald-300/10"
                  >
                    Draft delivery plan
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-cyan-300/20 bg-gradient-to-br from-cyan-300/[.08] via-violet-500/[.06] to-transparent p-4 shadow-lg shadow-cyan-950/20">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white"><Coins size={16} className="text-cyan-300" /> Micropayment rail</div>
              <span className="rounded-full border border-amber-300/25 bg-amber-300/10 px-2 py-1 text-[9px] font-bold tracking-wider text-amber-200">LOCKED</span>
            </div>
            <div className="mb-3 rounded-lg border border-white/10 bg-black/25 p-3">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-[.18em] text-zinc-500"><span>Settlement network</span><span>Base · USDC</span></div>
              <div className="mt-1 text-xs font-semibold text-zinc-200">Pre-production · no live earnings</div>
              <p className="mt-1 text-[10px] leading-4 text-zinc-500">Live spending stays disabled until owner authentication, durable replay protection and facilitator settlement are verified.</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                ["Signal lookup", "$0.01"],
                ["Agent task", "$0.05"],
                ["Spider mission", "$0.10"],
                ["Intel brief", "$0.25"],
              ].map(([label, price]) => (
                <div key={label} className="rounded-lg border border-white/10 bg-white/[.035] px-3 py-2">
                  <div className="text-[10px] text-zinc-500">{label}</div>
                  <div className="mt-1 font-mono text-sm font-semibold text-cyan-200">{price}</div>
                </div>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2 text-[10px] text-zinc-500"><ShieldCheck size={13} className="text-emerald-400" /> Indicative pricing only · not chargeable</div>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-surface p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-medium">
              <Brain size={16} className="text-accent" />
              Genius Strategy
            </div>
            {strategy ? (
              <div className="space-y-2 text-xs">
                <div className="font-medium text-accent2">{strategy.goal}</div>
                <div className="text-muted">{strategy.thesis}</div>
                <div className="flex flex-wrap gap-2">
                  <span className="rounded bg-zinc-800 px-2 py-0.5">{strategy.timeHorizon}</span>
                  <span className="rounded bg-zinc-800 px-2 py-0.5">{strategy.riskLevel}</span>
                  <span className="rounded bg-zinc-800 px-2 py-0.5">
                    conf {(strategy.confidence * 100).toFixed(0)}%
                  </span>
                </div>
                {strategy.evidence && (
                  <div className="rounded bg-black/30 p-2">
                    <div className="text-muted">Evidence · {strategy.evidence.sourcesUsed} sources</div>
                    {strategy.evidence.warnings.map((w, i) => (
                      <div key={i} className="text-amber-400">
                        ⚠ {w}
                      </div>
                    ))}
                  </div>
                )}
                <div className="pt-1">
                  <div className="mb-1 text-muted">Next actions</div>
                  <ul className="list-inside list-disc space-y-0.5">
                    {strategy.nextActions.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted">
                Run <code className="text-accent2">/genius &lt;goal&gt;</code> (better after{" "}
                <code className="text-accent2">/spider</code>).
              </p>
            )}
          </div>

          <div className="rounded-xl border border-zinc-800 bg-surface p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-medium">
              <Crosshair size={16} className="text-accent2" />
              Spider Swarm
            </div>
            {swarm ? (
              <div className="space-y-2 text-xs">
                <div className="text-muted">Topic: {swarm.topic}</div>
                {swarm.tasks.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between rounded bg-black/30 px-2 py-1.5"
                  >
                    <span className="truncate">{t.id}</span>
                    <span
                      className={
                        t.status === "done"
                          ? "text-emerald-400"
                          : t.status === "error"
                            ? "text-red-400"
                            : "text-muted"
                      }
                    >
                      {t.status}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted">
                Run <code className="text-accent2">/spider &lt;topic&gt;</code> to launch crawlers.
              </p>
            )}
          </div>

          <div className="rounded-xl border border-zinc-800 bg-surface p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-medium">
              <Users size={16} className="text-emerald-400" />
              Collaboration
            </div>
            <p className="text-xs text-muted">
              <code className="text-accent2">/collab create</code> ·{" "}
              <code className="text-accent2">/collab join &lt;id&gt;</code>
            </p>
          </div>

          <div className="rounded-xl border border-dashed border-zinc-700 p-4 text-center text-xs text-muted">
            <Bot size={18} className="mx-auto mb-2 opacity-60" />
            Operator allowlist
            <br />
            <span className="font-mono text-[10px]">{OWNER_ADDRESS}</span>
            <p className="mt-2 text-[10px] leading-4">Privilege check only. Not your session wallet and not a payout address.</p>
            <p className="mt-1 text-[10px]">Crawl hosts: {allowedHosts.length ? allowedHosts.join(", ") : "none configured"}</p>
          </div>
        </aside>
      </main>
    </div>
  );
}
