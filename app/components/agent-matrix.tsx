"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Activity, BookOpen, CheckCircle2, CircleDot, GitBranch, Radar, ShieldCheck } from "lucide-react";

const AgentGalaxy3D = dynamic(() => import("./agent-galaxy-3d"), { ssr: false, loading: () => <div className="h-[310px] animate-pulse rounded-xl border border-emerald-300/15 bg-[#020705]" /> });

const agents = [
  { id: "spider", name: "SPIDER", role: "Opportunity discovery", status: "ACTIVE", color: "cyan" },
  { id: "research", name: "RESEARCH", role: "Source validation", status: "READY", color: "emerald" },
  { id: "base", name: "BASE MONITOR", role: "Read-only chain signals", status: "READ-ONLY", color: "violet" },
  { id: "solana", name: "SOLANA MONITOR", role: "Read-only chain signals", status: "READ-ONLY", color: "violet" },
  { id: "memory", name: "MEMORY", role: "Knowledge indexing", status: "STANDBY", color: "amber" },
  { id: "risk", name: "RISK", role: "Policy and approval gates", status: "GUARD", color: "emerald" },
  { id: "approval", name: "APPROVAL", role: "Human approval queue", status: "GATED", color: "amber" },
  { id: "audit", name: "AUDIT", role: "Append-only evidence trail", status: "READY", color: "cyan" },
] as const;

const vaultFolders = [
  ["Agents", ["SpiderAgent.md", "ResearchAgent.md", "BaseMonitor.md", "SolanaMonitor.md", "MemoryAgent.md", "RiskAgent.md"]],
  ["Jobs", ["inbox.md", "active.md", "completed.md"]],
  ["Proofs", ["submitted.md", "verified.md", "rejected.md"]],
  ["Knowledge", ["index.md", "graph.md"]],
  ["Research", ["sources.md", "findings.md"]],
  ["Community", ["members.md", "contributions.md"]],
  ["Opportunities", ["github-issues.md", "bug-bounties.md", "hackathons.md"]],
  ["Audit", ["approvals.md", "evidence-index.md", "event-log.md"]],
  ["RevenueReports", ["settled-only.md", "monthly-summary.md"]],
] as const;

const pipeline = ["Signal", "Research", "Finding", "Proposal", "Approval", "Evidence"];

export default function AgentMatrix() {
  const [activeTab, setActiveTab] = useState<"swarm" | "vault" | "workflow">("swarm");
  const [expanded, setExpanded] = useState<string[]>(["Agents", "Opportunities"]);
  const totalNodes = useMemo(() => agents.length, []);

  function toggle(folder: string) {
    setExpanded((old) => old.includes(folder) ? old.filter((x) => x !== folder) : [...old, folder]);
  }

  return (
    <section className="border-b border-emerald-300/10 bg-[#030806]">
      <div className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.24em] text-emerald-300"><Activity size={13}/> Obsidian × Agent Matrix</div>
            <h2 className="mt-1 text-xl font-semibold tracking-wide text-white md:text-2xl">Community intelligence layer</h2>
            <p className="mt-1 max-w-2xl text-xs leading-5 text-zinc-500">Agent topology, knowledge-vault structure and approval flow. Status labels are interface scaffolding until connected to persistent worker telemetry.</p>
          </div>
          <div className="rounded-lg border border-emerald-300/20 bg-emerald-300/5 px-3 py-2 text-[10px] text-emerald-200">POLICY: HUMAN APPROVAL REQUIRED</div>
        </div>

        <div className="mb-3 flex flex-wrap gap-2">
          {([
            ["swarm", "Agent swarm"],
            ["vault", "Obsidian vault"],
            ["workflow", "Evidence workflow"],
          ] as const).map(([key, label]) => (
            <button key={key} type="button" onClick={() => setActiveTab(key)} className={`rounded-lg border px-3 py-2 text-xs transition ${activeTab === key ? "border-emerald-300/40 bg-emerald-300/10 text-emerald-200" : "border-white/10 bg-white/[.025] text-zinc-400 hover:border-white/20"}`}>{label}</button>
          ))}
        </div>

        {activeTab === "swarm" && (
          <>
          <div className="mb-3"><AgentGalaxy3D /></div>
          <div className="grid gap-3 md:grid-cols-[1.4fr_.8fr]">
            <div className="relative overflow-hidden rounded-xl border border-emerald-300/15 bg-[#050d0a] p-4">
              <div className="pointer-events-none absolute inset-0 opacity-30" style={{backgroundImage:"linear-gradient(rgba(0,255,102,.08) 1px, transparent 1px),linear-gradient(90deg,rgba(0,255,102,.08) 1px,transparent 1px)",backgroundSize:"28px 28px"}}/>
              <div className="relative grid grid-cols-2 gap-3 sm:grid-cols-3">
                {agents.map((agent, index) => (
                  <div key={agent.id} className="relative rounded-xl border border-emerald-300/15 bg-black/70 p-3 shadow-[0_0_24px_rgba(0,255,102,.035)]">
                    <div className="mb-2 flex items-center justify-between"><span className="h-2 w-2 rounded-full bg-emerald-300 shadow-[0_0_10px_#00ff66]"/><span className="text-[8px] tracking-widest text-zinc-500">0{index+1}</span></div>
                    <div className="text-[11px] font-bold tracking-wider text-emerald-100">{agent.name}</div>
                    <div className="mt-1 min-h-8 text-[10px] leading-4 text-zinc-500">{agent.role}</div>
                    <div className="mt-2 border-t border-white/10 pt-2 text-[9px] font-semibold tracking-widest text-cyan-300">{agent.status}</div>
                  </div>
                ))}
              </div>
              <div className="relative mt-3 flex items-center justify-between border-t border-emerald-300/10 pt-3 text-[10px] text-zinc-500"><span>{totalNodes + 2} agent roles mapped</span><span className="text-amber-300">Telemetry integration pending</span></div>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/30 p-4">
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-zinc-200"><Radar size={14} className="text-cyan-300"/> Opportunity radar</div>
              {[
                ["GitHub issues", "Discover public issues with reproducible scopes"],
                ["Bug bounties", "Track program rules and responsible disclosure"],
                ["Hackathons", "Monitor deadlines and eligibility"],
                ["Community tasks", "Collect opt-in contribution requests"],
              ].map(([title, detail]) => <div key={title} className="mb-2 rounded-lg border border-white/5 bg-white/[.025] p-2"><div className="text-[11px] font-medium text-emerald-100">{title}</div><div className="mt-1 text-[10px] leading-4 text-zinc-500">{detail}</div></div>)}
            </div>
          </div>
          </>
        )}

        {activeTab === "vault" && (
          <div className="grid gap-3 md:grid-cols-[.8fr_1.2fr]">
            <div className="rounded-xl border border-white/10 bg-black/35 p-4">
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-zinc-200"><BookOpen size={14} className="text-cyan-300"/> Vault explorer · proposed structure</div>
              {vaultFolders.map(([folder, files]) => <div key={folder} className="mb-2">
                <button type="button" onClick={() => toggle(folder)} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs text-emerald-200 hover:bg-white/5"><span>{expanded.includes(folder) ? "▾" : "▸"}</span><span>{folder}/</span></button>
                {expanded.includes(folder) && <div className="ml-6 border-l border-emerald-300/15 pl-3">{files.map((file) => <div key={file} className="py-1 text-[10px] text-zinc-500">{file}</div>)}</div>}
              </div>)}
            </div>
            <div className="rounded-xl border border-cyan-300/10 bg-[#071015] p-4">
              <div className="text-xs font-semibold text-cyan-100">Knowledge graph contract</div>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-[10px]">{["Agent","Task","Finding","Proposal","Approval","Proof"].map((item,i)=><span key={item} className="flex items-center gap-2"><span className="rounded-md border border-cyan-300/20 bg-cyan-300/5 px-2 py-1.5 text-cyan-100">{item}</span>{i!==5&&<GitBranch size={12} className="rotate-90 text-emerald-400"/>}</span>)}</div>
              <p className="mt-4 text-[11px] leading-5 text-zinc-500">Obsidian is the human-readable knowledge layer. Store source URLs, timestamps, content hashes and approval references in each note. Secrets, seed phrases and private keys must never enter the vault.</p>
            </div>
          </div>
        )}

        {activeTab === "workflow" && (
          <div className="rounded-xl border border-white/10 bg-black/35 p-4">
            <div className="mb-4 flex items-center gap-2 text-xs font-semibold text-zinc-200"><ShieldCheck size={14} className="text-emerald-300"/> Verifiable contribution and approval path</div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {pipeline.map((step,index)=><div key={step} className="rounded-lg border border-emerald-300/15 bg-emerald-300/[.035] p-3"><div className="mb-2 flex items-center justify-between"><span className="text-[9px] text-zinc-500">0{index+1}</span>{index===4?<ShieldCheck size={13} className="text-amber-300"/>:<CircleDot size={13} className="text-emerald-300"/>}</div><div className="text-xs font-semibold text-emerald-100">{step}</div><div className="mt-1 text-[9px] leading-4 text-zinc-500">{index===4?"Human decision":index===5?"Hash + audit record":"Evidence-linked stage"}</div></div>)}
            </div>
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-300/15 bg-amber-300/[.04] p-3 text-[10px] leading-4 text-amber-100/80"><CheckCircle2 size={14} className="mt-0.5 shrink-0"/> Contribution points are non-transferable reputation only. A proof hash can attest to a record, but does not prove that the underlying claim is true or create financial value.</div>
          </div>
        )}
      </div>
    </section>
  );
}
