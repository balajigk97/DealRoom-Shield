import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, FlaskConical, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AuditPane } from "@/components/dealroom/AuditPane";
import { OnePager } from "@/components/dealroom/OnePager";
import { ProposalPane } from "@/components/dealroom/ProposalPane";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { generateAnalysis } from "@/lib/dealroom.functions";
import { buildLocalAnalysis } from "@/lib/dealroom/engine";
import { proposalToText } from "@/lib/dealroom/format";
import { effectiveRiskScore } from "@/lib/dealroom/risk";
import { SAMPLE_INPUT } from "@/lib/dealroom/sample";
import type { Analysis, GenerateInput } from "@/lib/dealroom/types";
import { cn } from "@/lib/utils";

const DESCRIPTION =
  "Paste a client brief and get a scoped proposal plus a hostile buyer audit: deal risk score, scope-creep traps and one-click protective clauses.";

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

type Tab = "proposal" | "audit" | "onepager";

const STEPS = [
  "Reading the brief",
  "Scoping deliverables and exclusions",
  "Running the hostile buyer audit",
  "Scoring deal risk",
];

const EMPTY: GenerateInput = { brief: "", consultant: "", budget: "", timeline: "" };
const MIN_LOADING_MS = 2400;

function Index() {
  const [form, setForm] = useState<GenerateInput>(EMPTY);
  const [result, setResult] = useState<{ analysis: Analysis; consultant: string } | null>(null);
  const [activeIds, setActiveIds] = useState<string[]>([]);
  const [tab, setTab] = useState<Tab>("proposal");
  const [step, setStep] = useState(0);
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
      const wait = MIN_LOADING_MS - (Date.now() - started);
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      return { analysis, consultant: input.consultant.trim() };
    },
    onSuccess: (data) => {
      setResult(data);
      setActiveIds([]);
      setTab("proposal");
    },
  });
  const loading = mutation.isPending;

  useEffect(() => {
    if (!loading) return;
    setStep(0);
    const timer = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 650);
    return () => clearInterval(timer);
  }, [loading]);

  useEffect(() => {
    if (result) resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [result]);

  const set = (key: keyof GenerateInput) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const analysis = result?.analysis;
  const clauses = analysis ? analysis.audit.traps.filter((t) => activeIds.includes(t.id)) : [];
  const score = analysis ? effectiveRiskScore(analysis.audit.riskScore, analysis.audit.traps, activeIds) : 0;
  const consultant = result?.consultant ?? "";

  const toggle = (id: string, on: boolean) =>
    setActiveIds((ids) => (on ? [...ids, id] : ids.filter((x) => x !== id)));

  const copy = () => {
    if (!analysis) return;
    navigator.clipboard
      .writeText(proposalToText(analysis, clauses, consultant))
      .then(() => toast.success("Full proposal copied"))
      .catch(() => toast.error("Copy was blocked by the browser. Use Print / Save as PDF instead."));
  };

  const tabs: { id: Tab; label: string; desktop: string | null }[] = [
    { id: "proposal", label: "Proposal", desktop: "Proposal + Buyer Audit" },
    { id: "audit", label: "Buyer Audit", desktop: null },
    { id: "onepager", label: "One-Pager", desktop: "One-Pager" },
  ];

  return (
    <>
      <div className="min-h-screen print:hidden">
        <div className="bg-ink text-ink-foreground">
          <header className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-4 sm:px-6">
            <span className="grid size-9 shrink-0 place-items-center rounded-md border border-ink-line bg-ink-line/60">
              <ShieldCheck className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold tracking-tight">DealRoom Shield</p>
              <p className="truncate font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted">
                Adversarial Proposal Generator
              </p>
            </div>
          </header>
          <div className="mx-auto max-w-7xl px-4 pb-28 pt-6 sm:px-6 sm:pt-10">
            <h1 className="max-w-2xl text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
              Write the proposal. Then attack it the way the buyer will.
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-muted sm:text-base">
              Paste a client brief. Get a tightly scoped proposal and a hostile audit that finds the scope-creep traps
              before you hit send.
            </p>
          </div>
        </div>

        <main className="mx-auto -mt-20 max-w-7xl px-4 pb-16 sm:px-6">
          <form
            className="rounded-lg border border-border bg-card p-4 shadow-card sm:p-6"
            onSubmit={(e) => {
              e.preventDefault();
              if (form.brief.trim() && !loading) mutation.mutate(form);
            }}
          >
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
              <Label htmlFor="brief" className="text-sm font-semibold">
                Client brief, email or RFP notes
              </Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="border-risk-medium/40 bg-risk-medium-soft font-semibold text-risk-medium hover:bg-risk-medium-soft/70 hover:text-risk-medium"
                onClick={() => setForm(SAMPLE_INPUT)}
              >
                <FlaskConical /> Try Sample Data
              </Button>
            </div>
            <Textarea
              id="brief"
              value={form.brief}
              onChange={set("brief")}
              placeholder="Paste the raw brief here — messy is fine."
              className="mt-3 min-h-44 resize-y text-sm leading-relaxed"
              maxLength={20000}
            />
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div>
                <Label htmlFor="consultant" className="text-xs text-muted-foreground">
                  Consultant / agency name (optional)
                </Label>
                <Input id="consultant" value={form.consultant} onChange={set("consultant")} className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="budget" className="text-xs text-muted-foreground">
                  Target budget (optional)
                </Label>
                <Input id="budget" value={form.budget} onChange={set("budget")} className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="timeline" className="text-xs text-muted-foreground">
                  Timeline (optional)
                </Label>
                <Input id="timeline" value={form.timeline} onChange={set("timeline")} className="mt-1.5" />
              </div>
            </div>
            <div className="mt-5 grid gap-3 sm:flex sm:items-center sm:justify-between">
              <p className="text-xs text-muted-foreground">No sign-up. Nothing you paste is saved.</p>
              <Button type="submit" size="lg" disabled={!form.brief.trim() || loading} className="font-semibold">
                {loading ? <Loader2 className="animate-spin" /> : <Sparkles />}
                Generate Proposal &amp; Run Audit
              </Button>
            </div>
          </form>

          {loading && (
            <div className="mt-6 rounded-lg border border-border bg-card p-5 shadow-card sm:p-6" role="status">
              <p className="text-sm font-semibold">Working on your brief…</p>
              <ol className="mt-4 space-y-2.5">
                {STEPS.map((label, i) => (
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

          {analysis && !loading && (
            <div ref={resultsRef} className="scroll-mt-4 pt-8">
              <div className="sticky top-0 z-10 -mx-4 bg-background/95 px-4 py-3 backdrop-blur-sm sm:-mx-6 sm:px-6">
                <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-3 lg:grid-cols-[auto_minmax(0,1fr)]">
                  <div role="tablist" aria-label="Results" className="grid grid-cols-3 rounded-md border border-border bg-card p-1 lg:inline-grid lg:grid-cols-2">
                    {tabs.map((t) => {
                      const selected = t.id === tab;
                      const desktopSelected = t.id === "onepager" ? tab === "onepager" : tab !== "onepager";
                      return (
                        <button
                          key={t.id}
                          type="button"
                          role="tab"
                          aria-selected={selected}
                          onClick={() => setTab(t.id)}
                          className={cn(
                            "rounded-sm px-3 py-2 text-sm font-medium transition-colors",
                            selected ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                            t.desktop === null && "lg:hidden",
                            t.desktop !== null &&
                              (desktopSelected
                                ? "lg:bg-primary lg:text-primary-foreground"
                                : "lg:bg-transparent lg:text-muted-foreground"),
                          )}
                        >
                          <span className="lg:hidden">{t.label}</span>
                          <span className="hidden lg:inline">{t.desktop}</span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="hidden text-right font-mono text-[11px] uppercase tracking-wider text-muted-foreground lg:block">
                    {analysis.source === "ai" ? "AI analysis" : "Built-in analysis engine"}
                  </p>
                </div>
              </div>

              <div className={cn("mt-2 grid gap-6 lg:grid-cols-2", tab === "onepager" && "hidden")}>
                <div className={cn(tab !== "proposal" && "hidden lg:block")}>
                  <ProposalPane analysis={analysis} clauses={clauses} />
                </div>
                <div className={cn(tab !== "audit" && "hidden lg:block")}>
                  <AuditPane analysis={analysis} score={score} activeIds={activeIds} onToggle={toggle} />
                </div>
              </div>

              {tab === "onepager" && (
                <div className="mt-2">
                  <OnePager
                    analysis={analysis}
                    clauses={clauses}
                    score={score}
                    consultant={consultant}
                    onCopy={copy}
                    onPrint={() => window.print()}
                  />
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {analysis && (
        <div className="hidden print:block">
          <OnePager analysis={analysis} clauses={clauses} score={score} consultant={consultant} />
        </div>
      )}
    </>
  );
}
