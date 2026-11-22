"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Coins,
  Compass,
  FileText,
  Radar,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
} from "lucide-react";

const quests = [
  {
    id: "signal",
    name: "Signal Hunter",
    category: "Research",
    reward: 100,
    price: "$0.01–$0.05 / signal",
    description: "Turn a noisy topic into a small, source-backed intelligence brief.",
    steps: [
      "Choose one narrow question a real customer would pay to understand.",
      "Find at least three independent public sources and record their dates.",
      "Separate confirmed facts from estimates, opinions and unknowns.",
      "Write a five-bullet summary with source links and a clear next action.",
    ],
    deliverable: "A concise, source-linked intelligence brief with findings, caveats and next steps.",
  },
  {
    id: "lead",
    name: "Lead Forge",
    category: "Business research",
    reward: 120,
    price: "$0.05–$0.25 / qualified lead batch",
    description: "Build a small, defensible prospect list around a specific business problem.",
    steps: [
      "Pick one customer segment and one costly problem they openly discuss.",
      "Identify three relevant organisations using public business information.",
      "Verify each organisation's website and public business contact page.",
      "Write a short, relevant outreach angle for each organisation without inventing facts.",
    ],
    deliverable: "A three-company prospect sheet with evidence links and tailored outreach angles.",
  },
  {
    id: "brief",
    name: "Micro-Work Studio",
    category: "Productised service",
    reward: 150,
    price: "$0.10–$0.25 / task · higher for scoped reports",
    description: "Package research into a small deliverable an agent or business can buy.",
    steps: [
      "Choose a repeatable task with a clear buyer and measurable outcome.",
      "Define exactly what is included, excluded and delivered.",
      "Set acceptance criteria that a customer can check in under two minutes.",
      "Draft a transparent price test and a delivery-time promise you can meet.",
    ],
    deliverable: "A productised micro-service offer with scope, acceptance criteria and a test price.",
  },
];

const agents = [
  { name: "SCOUT", role: "Finds candidate signals and public sources.", icon: Radar },
  { name: "VERIFIER", role: "Checks dates, source quality and unsupported claims.", icon: ShieldCheck },
  { name: "SYNTHESIZER", role: "Turns verified notes into a customer-ready deliverable.", icon: FileText },
];

export default function SpiderQuestPage() {
  const [selectedId, setSelectedId] = useState(quests[0].id);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [claimed, setClaimed] = useState<string[]>([]);
  const [xp, setXp] = useState(0);
  const [offerReady, setOfferReady] = useState(false);
  const quest = quests.find((item) => item.id === selectedId) ?? quests[0];
  const progress = quest.steps.filter((_, index) => checked[`${quest.id}:${index}`]).length;
  const done = progress === quest.steps.length;
  const alreadyClaimed = claimed.includes(quest.id);
  const rank = xp >= 300 ? "Signal Architect" : xp >= 150 ? "Mission Builder" : xp >= 100 ? "Scout Initiate" : "Rookie Scout";

  const offerText = useMemo(
    () =>
      `SERVICE OFFER: ${quest.name}\n\n${quest.deliverable}\n\nProcess: Scout public information → verify evidence → synthesize the deliverable.\nAcceptance: Every material claim has a source or is clearly labelled as an estimate.\nIndicative test pricing: ${quest.price}. This is a pricing hypothesis, not a guaranteed sale or earning.\n\nPayment: accept only through a real, verified checkout/settlement flow. This demo does not collect payments.`,
    [quest]
  );

  function toggleStep(index: number) {
    const key = `${quest.id}:${index}`;
    setChecked((previous) => ({ ...previous, [key]: !previous[key] }));
  }

  function claimReward() {
    if (!done || alreadyClaimed) return;
    setXp((previous) => previous + quest.reward);
    setClaimed((previous) => [...previous, quest.id]);
    setOfferReady(false);
  }

  return (
    <main className="min-h-screen bg-[#080a13] text-zinc-100">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-zinc-400 transition hover:text-cyan-200">
          <ArrowLeft size={16} /> Back to Command Center
        </Link>

        <header className="mt-7 grid gap-6 rounded-3xl border border-cyan-300/15 bg-gradient-to-br from-cyan-300/[.09] via-violet-500/[.08] to-fuchsia-400/[.04] p-6 md:grid-cols-[1fr_auto] md:items-center md:p-8">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[.2em] text-cyan-200">
              <Sparkles size={13} /> MIKA × SPIDER · playable earning lab
            </div>
            <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">
              SPIDER <span className="genius-gradient">QUEST</span>
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-300 sm:text-base">
              Play through real-world micro-work missions. Learn to discover demand, verify evidence and package useful work that a customer or agent could buy.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/30 p-5 md:min-w-52">
            <div className="text-[10px] uppercase tracking-[.2em] text-zinc-500">Your training profile</div>
            <div className="mt-2 flex items-center gap-2 text-xl font-bold text-amber-200"><Trophy size={20} /> {xp} XP</div>
            <div className="mt-1 text-sm text-cyan-200">{rank}</div>
            <div className="mt-3 text-[11px] text-zinc-500">XP is local game progress, not a token, cash balance or payout.</div>
          </div>
        </header>

        <section className="mt-6 grid gap-4 md:grid-cols-3">
          {agents.map((agent) => {
            const Icon = agent.icon;
            return (
              <article key={agent.name} className="rounded-2xl border border-white/10 bg-white/[.035] p-4">
                <div className="flex items-center gap-2 text-xs font-bold tracking-[.16em] text-cyan-200"><Icon size={16} /> {agent.name}</div>
                <p className="mt-2 text-sm text-zinc-400">{agent.role}</p>
                <div className="mt-3 text-[10px] uppercase tracking-wider text-amber-200">Guided game workflow · not a live agent call</div>
              </article>
            );
          })}
        </section>

        <section className="mt-7 grid gap-5 lg:grid-cols-[.85fr_1.15fr]">
          <div className="rounded-2xl border border-white/10 bg-[#0d1020] p-4 sm:p-5">
            <div className="mb-4 flex items-center gap-2 text-sm font-semibold"><Compass size={17} className="text-cyan-300" /> Choose your mission</div>
            <div className="space-y-3">
              {quests.map((item) => {
                const count = item.steps.filter((_, index) => checked[`${item.id}:${index}`]).length;
                const complete = claimed.includes(item.id);
                return (
                  <button
                    key={item.id}
                    onClick={() => { setSelectedId(item.id); setOfferReady(false); }}
                    className={`w-full rounded-xl border p-4 text-left transition ${selectedId === item.id ? "border-cyan-300/50 bg-cyan-300/[.08]" : "border-white/10 bg-black/20 hover:border-white/25"}`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-semibold">{item.name}</span>
                      {complete ? <CheckCircle2 size={17} className="text-emerald-300" /> : <span className="text-xs text-amber-200">+{item.reward} XP</span>}
                    </div>
                    <div className="mt-1 text-xs text-zinc-500">{item.category} · {count}/{item.steps.length} steps</div>
                    <p className="mt-2 text-sm text-zinc-400">{item.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0d1020] p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[.2em] text-cyan-200">{quest.category} mission</div>
                <h2 className="mt-1 text-2xl font-bold">{quest.name}</h2>
                <p className="mt-2 text-sm text-zinc-400">{quest.description}</p>
              </div>
              <div className="rounded-xl border border-amber-300/20 bg-amber-300/[.06] px-3 py-2 text-right">
                <div className="text-[10px] uppercase tracking-wider text-zinc-500">Training reward</div>
                <div className="font-mono text-lg font-bold text-amber-200">+{quest.reward} XP</div>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between text-xs text-zinc-400">
              <span>Mission checklist</span><span>{progress}/{quest.steps.length} complete</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gradient-to-r from-cyan-300 to-violet-400 transition-all" style={{ width: `${(progress / quest.steps.length) * 100}%` }} />
            </div>

            <div className="mt-5 space-y-3">
              {quest.steps.map((step, index) => {
                const key = `${quest.id}:${index}`;
                const isChecked = Boolean(checked[key]);
                return (
                  <button key={key} onClick={() => toggleStep(index)} className="flex w-full items-start gap-3 rounded-xl border border-white/10 bg-black/20 p-3 text-left hover:border-cyan-300/30">
                    {isChecked ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-300" /> : <Circle size={18} className="mt-0.5 shrink-0 text-zinc-600" />}
                    <span className={`text-sm leading-6 ${isChecked ? "text-zinc-500 line-through" : "text-zinc-200"}`}>{step}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <button onClick={claimReward} disabled={!done || alreadyClaimed} className="rounded-xl bg-cyan-300 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-cyan-200 disabled:cursor-not-allowed disabled:opacity-40">
                {alreadyClaimed ? "XP already claimed" : "Complete mission · claim XP"}
              </button>
              <button onClick={() => setOfferReady(true)} disabled={!alreadyClaimed} className="rounded-xl border border-violet-300/30 px-4 py-2.5 text-sm font-semibold text-violet-200 hover:bg-violet-300/10 disabled:cursor-not-allowed disabled:opacity-40">
                Build client offer
              </button>
            </div>
            {!done && <p className="mt-3 text-xs text-zinc-500">Complete the checklist to unlock the training XP.</p>}
            {alreadyClaimed && <p className="mt-3 text-xs text-emerald-300">Mission recorded in this browser session. Your XP is a game score only.</p>}
          </div>
        </section>

        {offerReady && (
          <section className="mt-6 rounded-2xl border border-violet-300/20 bg-violet-300/[.05] p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-violet-200"><Target size={17} /> Client-ready offer draft</div>
            <pre className="mt-4 whitespace-pre-wrap rounded-xl border border-white/10 bg-black/30 p-4 font-sans text-sm leading-6 text-zinc-300">{offerText}</pre>
            <p className="mt-3 text-xs text-zinc-500">This creates a draft only. It does not publish a listing, contact a buyer, run a paid agent or receive money.</p>
          </section>
        )}

        <section className="mt-7 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-emerald-300/15 bg-emerald-300/[.04] p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-200"><Coins size={17} /> How this can become revenue</div>
            <ol className="mt-3 list-inside list-decimal space-y-2 text-sm leading-6 text-zinc-300">
              <li>Find a specific business or agent problem.</li>
              <li>Produce a useful, evidence-backed deliverable.</li>
              <li>Offer it with a clear scope, price and acceptance test.</li>
              <li>Collect only through an actual checkout and count revenue only after verified settlement.</li>
            </ol>
          </div>
          <div className="rounded-2xl border border-amber-300/15 bg-amber-300/[.04] p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-amber-200"><ShieldCheck size={17} /> Honest earning status</div>
            <p className="mt-3 text-sm leading-6 text-zinc-300">The command center's Base USDC rail remains locked pending owner authentication, durable replay protection and facilitator settlement reconciliation. This game does not move funds or promise earnings.</p>
            <p className="mt-3 text-xs text-zinc-500">Indicative test prices: {quest.price}. Validate buyer demand and operating costs before charging.</p>
          </div>
        </section>

        <footer className="mt-8 border-t border-white/10 py-5 text-center text-xs text-zinc-600">
          MIKA × SPIDER QUEST · Learn by building useful work · No cash rewards in this demo
        </footer>
      </div>
    </main>
  );
}
