import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, Loader2, ShieldCheck, Sparkles, Swords, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AgentTraceBar } from "@/components/dealroom/AgentTraceBar";
import { AuditPane } from "@/components/dealroom/AuditPane";
import { BriefInput } from "@/components/dealroom/BriefInput";
import { BriefXRay } from "@/components/dealroom/BriefXRay";
import { BuyerSparring } from "@/components/dealroom/BuyerSparring";
import { ClientEmailPane } from "@/components/dealroom/ClientEmailPane";
import { InstallAppButton } from "@/components/dealroom/InstallAppButton";
import { OnePager } from "@/components/dealroom/OnePager";
import { ProposalPane } from "@/components/dealroom/ProposalPane";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { generateAnalysis } from "@/lib/dealroom.functions";
import { downloadProposalDocx } from "@/lib/dealroom/docx-export";
import { buildLocalAnalysis } from "@/lib/dealroom/engine";
import { proposalToMarkdown, proposalToText } from "@/lib/dealroom/format";
import { applyResolvedGaps, extractGapSlots } from "@/lib/dealroom/gaps";
import { effectiveRiskScore } from "@/lib/dealroom/risk";
import { BUYER_PERSONAS, type Analysis, type BuyerPersona, type GenerateInput } from "@/lib/dealroom/types";
import { cn } from "@/lib/utils";

const DESCRIPTION =
  "Paste a client brief and get a scoped proposal plus a hostile buyer audit: deal risk score, Margin-at-Risk, Brief X-Ray, and one-click protective clauses.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "DealRoom Shield — Adversarial Proposal Generator" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "DealRoom Shield — Adversarial Proposal Generator" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

type Tab = "proposal" | "audit" | "onepager" | "email" | "spar";

const AGENT_STEPS = [
  "Agent 1 · Scope Architect drafting strictly grounded deliverables",
  "Agent 2 · Hostile Buyer Red-Teamer attacking proposal loopholes",
  "Agent 3 · Contract Shield Counsel writing clauses & rebuttals",
];

const MOBILE_TABS: { id: Tab; label: string }[] = [
  { id: "proposal", label: "Proposal" },
  { id: "audit", label: "Audit" },
  { id: "onepager", label: "One-Pager" },
  { id: "email", label: "Email" },
  { id: "spar", label: "Spar" },
];

function TabButton({ label, selected, onSelect }: { label: string; selected: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onSelect}
      className={cn(
        "whitespace-nowrap rounded-sm px-3 py-2 text-xs font-medium transition-colors sm:text-sm",
        selected ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </button>
  );
}

const EMPTY: GenerateInput = { brief: "", consultant: "", budget: "", timeline: "", persona: "stakeholder" };
const MIN_LOCAL_SETTLE_MS = 500;

interface RunResult {
  analysis: Analysis;
  brief: string;
  consultant: string;
}

function Index() {
  const [form, setForm] = useState<GenerateInput>(EMPTY);
  const [result, setResult] = useState<RunResult | null>(null);
  const [activeIds, setActiveIds] = useState<string[]>([]);
  const [resolvedGaps, setResolvedGaps] = useState<Record<string, string>>({});
  const [highlightedTrapId, setHighlightedTrapId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("proposal");
  const [step, setStep] = useState(0);
  const [fileReading, setFileReading] = useState(false);
  const resultsRef = useRef<HTMLDivElement>(null);
  const runAi = useServerFn(generateAnalysis);

  const mutation = useMutation({
    mutationFn: async (input: GenerateInput) => {
      const started = Date.now();
      let analysis: Analysis;
      try {
        const res = await runAi({ data: input });
        analysis = res.ok ? res.analysis : buildLocalAnalysis(input);
      } catch {
        analysis = buildLocalAnalysis(input);
      }
      const wait = MIN_LOCAL_SETTLE_MS - (Date.now() - started);
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      return { analysis, brief: input.brief.trim(), consultant: input.consultant.trim() };
    },
    onSuccess: (data) => {
      setResult(data);
      setActiveIds([]);
      setResolvedGaps({});
      setHighlightedTrapId(null);
      setTab("proposal");
    },
  });
  const loading = mutation.isPending;

  useEffect(() => {
    if (!loading) return;
    setStep(0);
    const timer = setInterval(() => setStep((s) => Math.min(s + 1, AGENT_STEPS.length - 1)), 900);
    return () => clearInterval(timer);
  }, [loading]);

  useEffect(() => {
    if (result) resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [result]);

  useEffect(() => {
    if (!highlightedTrapId) return;
    const timer = setTimeout(() => setHighlightedTrapId(null), 2200);
    return () => clearTimeout(timer);
  }, [highlightedTrapId]);

  const setField = (key: "consultant" | "budget" | "timeline") => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const setPersona = (persona: BuyerPersona) => setForm((f) => ({ ...f, persona }));

  const rawAnalysis = result?.analysis;
  const rawClauses = rawAnalysis ? rawAnalysis.audit.traps.filter((t) => activeIds.includes(t.id)) : [];
  const gapSlots = rawAnalysis ? extractGapSlots(rawAnalysis.proposal, rawClauses, resolvedGaps) : [];
  const resolvedGapCount = gapSlots.filter((s) => s.value.length > 0).length;
  const unresolvedGapLabels = gapSlots.filter((s) => !s.value).map((s) => s.label);

  const applied = rawAnalysis ? applyResolvedGaps(rawAnalysis, rawClauses, resolvedGaps) : null;
  const exportAnalysis = applied?.analysis;
  const exportClauses = applied?.clauses ?? [];

  const score = rawAnalysis
    ? effectiveRiskScore(rawAnalysis.audit.riskScore, rawAnalysis.audit.traps, activeIds, resolvedGapCount)
    : 0;
  const consultant = result?.consultant ?? "";

  const toggleClause = (id: string, on: boolean) =>
    setActiveIds((ids) => (on ? (ids.includes(id) ? ids : [...ids, id]) : ids.filter((x) => x !== id)));

  const armClause = (id: string) => toggleClause(id, true);

  const resolveGap = (key: string, value: string) => {
    setResolvedGaps((prev) => {
      if (!value) {
        const next = { ...prev };
        delete next[key];
        return next;
      }
      return { ...prev, [key]: value };
    });
  };

  const jumpToTrap = (trapId: string) => {
    setHighlightedTrapId(trapId);
    if (tab !== "proposal" && tab !== "audit") {
      setTab("audit");
    } else if (window.innerWidth < 1024) {
      setTab("audit");
    }
    setTimeout(() => {
      document.getElementById(`audit-${trapId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
  };

  const copyPlain = () => {
    if (!exportAnalysis) return;
    navigator.clipboard
      .writeText(proposalToText(exportAnalysis, exportClauses, consultant))
      .then(() => toast.success("Full proposal copied"))
      .catch(() => toast.error("Copy was blocked by the browser. Use Print / Save as PDF instead."));
  };

  const copyMarkdown = () => {
    if (!exportAnalysis) return;
    navigator.clipboard
      .writeText(proposalToMarkdown(exportAnalysis, exportClauses, consultant, score))
      .then(() => toast.success("Markdown proposal copied"))
      .catch(() => toast.error("Copy was blocked by the browser."));
  };

  const exportDocx = async () => {
    if (!exportAnalysis) return;
    try {
      await downloadProposalDocx(exportAnalysis, exportClauses, consultant, score);
      toast.success("Word document (.docx) downloaded");
    } catch {
      toast.error("Could not generate .docx file. Try Copy Text or Print / Save PDF.");
    }
  };

  const currentPersona: BuyerPersona = form.persona ?? "stakeholder";

  return (
    <>
      <div className="min-h-screen print:hidden">
        <div className="bg-ink text-ink-foreground pwa-safe-top">
          <header className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-md border border-ink-line bg-ink-line/60">
                <ShieldCheck className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-base font-semibold tracking-tight">DealRoom Shield</p>
                <p className="truncate font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted">
                  Adversarial Proposal Generator
                </p>
              </div>
            </div>
            <InstallAppButton />
          </header>
          <div className="mx-auto max-w-7xl px-4 pb-28 pt-5 sm:px-6 sm:pt-9">
            <h1 className="max-w-2xl text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
              Write the proposal. Then attack it the way the buyer will.
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-muted sm:text-base">
              Paste a client brief or drop a file. Our 3-agent adversarial pipeline drafts a tightly scoped proposal,
              red-teams it for scope-creep traps, and quantifies margin at risk before you hit send.
            </p>
          </div>
        </div>

        <main className="mx-auto -mt-20 max-w-7xl px-4 pb-16 sm:px-6">
          <form
            className="rounded-lg border border-border bg-card p-4 shadow-card sm:p-6"
            onSubmit={(e) => {
              e.preventDefault();
              if (form.brief.trim() && !loading && !fileReading) mutation.mutate(form);
            }}
          >
            <BriefInput
              value={form.brief}
              disabled={loading}
              onChange={(brief) => setForm((f) => ({ ...f, brief }))}
              onSample={() =>
                setForm((f) => ({ ...f, consultant: "Northbeam Studio", budget: "$25,000", timeline: "" }))
              }
              onBusyChange={setFileReading}
            />

            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div>
                <Label htmlFor="consultant" className="text-xs text-muted-foreground">
                  Consultant / agency name (optional)
                </Label>
                <Input id="consultant" value={form.consultant} onChange={setField("consultant")} className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="budget" className="text-xs text-muted-foreground">
                  Target budget (optional)
                </Label>
                <Input id="budget" value={form.budget} onChange={setField("budget")} className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="timeline" className="text-xs text-muted-foreground">
                  Timeline (optional)
                </Label>
                <Input id="timeline" value={form.timeline} onChange={setField("timeline")} className="mt-1.5" />
              </div>
            </div>

            <div className="mt-5 border-t border-border pt-4">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Users className="size-3.5" />
                <span>Audit Persona — who will attack your proposal?</span>
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Hostile buyer persona">
                {BUYER_PERSONAS.map((p) => {
                  const selected = currentPersona === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={loading}
                      onClick={() => setPersona(p.id)}
                      className={cn(
                        "rounded-md border px-3 py-2.5 text-left transition-colors",
                        selected
                          ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                          : "border-border bg-background hover:bg-accent/50",
                      )}
                    >
                      <span className="block text-xs font-semibold text-foreground">{p.label}</span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">{p.focus}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:flex sm:items-center sm:justify-between">
              <p className="text-xs text-muted-foreground">
                No sign-up. Documents stay on your device. Works offline too.
              </p>
              <Button
                type="submit"
                size="lg"
                disabled={!form.brief.trim() || loading || fileReading}
                className="font-semibold"
              >
                {loading ? <Loader2 className="animate-spin" /> : <Sparkles />}
                Run 3-Agent Audit &amp; Generate
              </Button>
            </div>
          </form>

          {loading && (
            <div className="mt-6 rounded-lg border border-border bg-card p-5 shadow-card sm:p-6" role="status">
              <p className="text-sm font-semibold">Running 3-agent adversarial orchestration…</p>
              <ol className="mt-4 space-y-2.5">
                {AGENT_STEPS.map((label, i) => (
                  <li
                    key={label}
                    className={cn("flex items-center gap-2.5 text-sm", i > step && "text-muted-foreground/60")}
                  >
                    {i < step ? (
                      <Check className="size-4 text-risk-low" />
                    ) : i === step ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <span className="size-4 rounded-full border border-border" />
                    )}
                    {label}
                  </li>
                ))}
              </ol>
            </div>
          )}

          {rawAnalysis && exportAnalysis && !loading && (
            <div ref={resultsRef} className="scroll-mt-4 pt-8">
              <AgentTraceBar
                trace={rawAnalysis.trace}
                source={rawAnalysis.source}
                persona={rawAnalysis.persona}
              />

              <div className="sticky top-0 z-10 -mx-4 bg-background/95 px-4 py-3 backdrop-blur-sm sm:-mx-6 sm:px-6">
                <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-3 lg:grid-cols-[auto_minmax(0,1fr)]">
                  <div
                    role="tablist"
                    aria-label="Results"
                    className="flex gap-1 overflow-x-auto rounded-md border border-border bg-card p-1 lg:hidden"
                  >
                    {MOBILE_TABS.map((t) => (
                      <TabButton key={t.id} label={t.label} selected={tab === t.id} onSelect={() => setTab(t.id)} />
                    ))}
                  </div>
                  <div
                    role="tablist"
                    aria-label="Results"
                    className="hidden items-center gap-1 rounded-md border border-border bg-card p-1 lg:inline-flex"
                  >
                    <TabButton
                      label="Proposal + Buyer Audit"
                      selected={tab === "proposal" || tab === "audit"}
                      onSelect={() => setTab("proposal")}
                    />
                    <TabButton
                      label="One-Pager & Export"
                      selected={tab === "onepager"}
                      onSelect={() => setTab("onepager")}
                    />
                    <TabButton label="Client Email" selected={tab === "email"} onSelect={() => setTab("email")} />
                    <button
                      type="button"
                      role="tab"
                      aria-selected={tab === "spar"}
                      onClick={() => setTab("spar")}
                      className={cn(
                        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm px-3 py-2 text-sm font-medium transition-colors",
                        tab === "spar"
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <Swords className="size-3.5" />
                      Spar Buyer
                    </button>
                  </div>
                  <p className="hidden text-right font-mono text-[11px] uppercase tracking-wider text-muted-foreground lg:block">
                    {activeIds.length}/{rawAnalysis.audit.traps.length} clauses · {resolvedGapCount} gaps resolved
                  </p>
                </div>
              </div>

              {(tab === "proposal" || tab === "audit") && (
                <>
                  <div className="mt-2">
                    <BriefXRay
                      brief={result.brief}
                      traps={rawAnalysis.audit.traps}
                      activeIds={activeIds}
                      onSelectTrap={jumpToTrap}
                    />
                  </div>
                  <div className="grid gap-6 lg:grid-cols-2">
                    <div className={cn(tab !== "proposal" && "hidden lg:block")}>
                      <ProposalPane
                        analysis={rawAnalysis}
                        clauses={rawClauses}
                        resolvedGaps={resolvedGaps}
                        onResolveGap={resolveGap}
                      />
                    </div>
                    <div className={cn(tab !== "audit" && "hidden lg:block")}>
                      <AuditPane
                        analysis={rawAnalysis}
                        score={score}
                        activeIds={activeIds}
                        resolvedGapCount={resolvedGapCount}
                        highlightedTrapId={highlightedTrapId}
                        onToggle={toggleClause}
                      />
                    </div>
                  </div>
                </>
              )}

              {tab === "onepager" && (
                <div className="mt-2">
                  <OnePager
                    analysis={exportAnalysis}
                    clauses={exportClauses}
                    score={score}
                    baseScore={rawAnalysis.audit.riskScore}
                    resolvedGapCount={resolvedGapCount}
                    consultant={consultant}
                    onCopy={copyPlain}
                    onCopyMarkdown={copyMarkdown}
                    onDownloadDocx={exportDocx}
                    onPrint={() => window.print()}
                  />
                </div>
              )}

              {tab === "email" && (
                <div className="mt-2">
                  <ClientEmailPane
                    analysis={exportAnalysis}
                    clauses={exportClauses}
                    consultant={consultant}
                    unresolvedGapLabels={unresolvedGapLabels}
                  />
                </div>
              )}

              {tab === "spar" && (
                <div className="mt-2">
                  <BuyerSparring
                    brief={result.brief}
                    analysis={exportAnalysis}
                    activeIds={activeIds}
                    onArmClause={armClause}
                  />
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {exportAnalysis && rawAnalysis && (
        <div className="hidden print:block">
          <OnePager
            analysis={exportAnalysis}
            clauses={exportClauses}
            score={score}
            baseScore={rawAnalysis.audit.riskScore}
            resolvedGapCount={resolvedGapCount}
            consultant={consultant}
          />
        </div>
      )}
    </>
  );
}
