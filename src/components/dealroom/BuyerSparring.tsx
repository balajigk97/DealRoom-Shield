import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertTriangle,
  Loader2,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Swords,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  buildLocalSparTurn,
  buildSparInput,
  findTrapById,
  type SparHistoryItem,
  type SparTurn,
} from "@/lib/dealroom/sparring-local";
import { getPersonaMeta, type Analysis } from "@/lib/dealroom/types";
import { sparWithBuyer } from "@/lib/sparring.functions";
import { cn } from "@/lib/utils";
import { Eyebrow, Panel } from "./bits";

interface Props {
  brief: string;
  analysis: Analysis;
  activeIds: string[];
  onArmClause: (trapId: string) => void;
}

interface ChatEntry {
  id: string;
  role: "buyer" | "consultant";
  text: string;
  meta?: SparTurn;
}

const MAX_TURNS = 3;

export function BuyerSparring({ brief, analysis, activeIds, onArmClause }: Props) {
  const [entries, setEntries] = useState<ChatEntry[]>([]);
  const [draft, setDraft] = useState("");
  const runSpar = useServerFn(sparWithBuyer);
  const personaMeta = getPersonaMeta(analysis.persona);

  const buyerTurns = entries.filter((e) => e.role === "buyer").length;
  const latestBuyer = entries.toReversed().find((e) => e.role === "buyer")?.meta;
  const exposedCount = analysis.audit.traps.length - activeIds.length;

  const mutation = useMutation({
    mutationFn: async (params: { nextHistory: SparHistoryItem[]; userMessage: string; overrideIds?: string[] }) => {
      const idsToUse = params.overrideIds ?? activeIds;
      const input = buildSparInput(brief, analysis, idsToUse, params.nextHistory, params.userMessage);
      try {
        const res = await runSpar({ data: input });
        return res.ok ? res.turn : buildLocalSparTurn(input, analysis);
      } catch {
        return buildLocalSparTurn(input, analysis);
      }
    },
    onSuccess: (turn) => {
      setEntries((prev) => [
        ...prev,
        {
          id: `buyer-${prev.length}-${turn.reply.slice(0, 12)}`,
          role: "buyer",
          text: turn.reply,
          meta: turn,
        },
      ]);
    },
  });

  const startOrReset = (overrideIds?: string[]) => {
    setEntries([]);
    setDraft("");
    mutation.mutate(
      overrideIds
        ? { nextHistory: [], userMessage: "", overrideIds }
        : { nextHistory: [], userMessage: "" },
    );
  };

  const sendReply = (message: string) => {
    const clean = message.trim();
    if (!clean || mutation.isPending || buyerTurns >= MAX_TURNS) return;
    const nextHistory: SparHistoryItem[] = [
      ...entries.map((e) => ({ role: e.role, text: e.text })),
      { role: "consultant", text: clean },
    ];
    setEntries((prev) => [...prev, { id: `user-${prev.length}`, role: "consultant", text: clean }]);
    setDraft("");
    mutation.mutate({ nextHistory, userMessage: clean });
  };

  const armAndRetest = (trapId: string) => {
    const nextIds = activeIds.includes(trapId) ? activeIds : [...activeIds, trapId];
    onArmClause(trapId);
    startOrReset(nextIds);
  };

  return (
    <div className="mx-auto max-w-4xl">
      <Panel className="overflow-hidden">
        <header className="bg-ink px-5 py-4 text-ink-foreground sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="grid size-8 place-items-center rounded-md border border-ink-line bg-ink-line/60">
                <Swords className="size-4" />
              </span>
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                  Live Adversarial Stress-Test · {personaMeta.label}
                </p>
                <h2 className="text-base font-semibold tracking-tight">Spar With the Hostile Buyer</h2>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "rounded-sm px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider",
                  exposedCount === 0
                    ? "bg-risk-low-soft text-risk-low"
                    : "bg-risk-high-soft text-risk-high",
                )}
              >
                {activeIds.length}/{analysis.audit.traps.length} shields armed
              </span>
              {entries.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={mutation.isPending}
                  onClick={() => startOrReset()}
                  className="h-8 border-ink-line bg-ink-line/40 text-xs text-ink-foreground hover:bg-ink-line hover:text-ink-foreground"
                >
                  <RotateCcw className="size-3.5" /> Re-Test Current Shields
                </Button>
              )}
            </div>
          </div>
        </header>

        <div className="p-5 sm:p-6">
          {entries.length === 0 && !mutation.isPending ? (
            <div className="rounded-md border border-dashed border-border bg-background/60 p-6 text-center">
              <p className="text-sm font-semibold text-foreground">
                Ready to test your proposal against a {personaMeta.label}?
              </p>
              <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-muted-foreground">
                {exposedCount > 0
                  ? `You currently have ${exposedCount} unshielded ${exposedCount === 1 ? "trap" : "traps"}. The simulated buyer will inspect your live proposal and try to exploit them over 3 rapid turns.`
                  : "All 3 protective clauses are armed! Test whether your pricing and timeline hold up under tough negotiation pressure."}
              </p>
              <Button className="mt-4 font-semibold" onClick={() => startOrReset()}>
                <Swords /> Start 3-Turn Sparring Session
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <Eyebrow>
                  Negotiation Transcript · Turn {Math.min(MAX_TURNS, Math.max(1, buyerTurns))} of {MAX_TURNS}
                </Eyebrow>
                {latestBuyer && (
                  <span className="font-mono text-[11px] uppercase">
                    {latestBuyer.source === "ai" ? "AI Buyer" : "Local Simulator"}
                  </span>
                )}
              </div>

              <div className="space-y-3">
                {entries.map((entry) => {
                  const exploitedTrap =
                    entry.role === "buyer"
                      ? findTrapById(analysis.audit.traps, entry.meta?.exploitedTrapId ?? null)
                      : undefined;
                  const alreadyArmed = exploitedTrap ? activeIds.includes(exploitedTrap.id) : false;

                  return (
                    <div
                      key={entry.id}
                      className={cn(
                        "rounded-lg border p-4 text-sm leading-relaxed",
                        entry.role === "buyer"
                          ? "border-border bg-muted/40"
                          : "ml-auto max-w-[85%] border-primary/20 bg-primary text-primary-foreground",
                      )}
                    >
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={cn(
                            "font-mono text-[10px] font-semibold uppercase tracking-wider",
                            entry.role === "buyer" ? "text-muted-foreground" : "text-primary-foreground/80",
                          )}
                        >
                          {entry.role === "buyer" ? personaMeta.label : "You (Consultant)"}
                        </span>
                        {entry.meta?.exploitedGap && (
                          <span className="inline-flex items-center gap-1 rounded-sm bg-risk-high-soft px-2 py-0.5 font-mono text-[10px] font-semibold text-risk-high">
                            <AlertTriangle className="size-3" />
                            Exploited: {entry.meta.exploitedGap}
                          </span>
                        )}
                      </div>

                      <p>{entry.text}</p>

                      {exploitedTrap && !alreadyArmed && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-risk-high/25 bg-card px-3 py-2">
                          <span className="text-xs text-muted-foreground">
                            Shield this loophole by injecting{" "}
                            <strong className="text-foreground">{exploitedTrap.clauseTitle}</strong>.
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 border-risk-low/40 bg-risk-low-soft text-xs font-semibold text-risk-low hover:bg-risk-low-soft/80 hover:text-risk-low"
                            onClick={() => armAndRetest(exploitedTrap.id)}
                          >
                            <ShieldCheck className="size-3.5" /> Arm Clause &amp; Re-Test
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}

                {mutation.isPending && (
                  <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 p-4 text-xs text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" />
                    {personaMeta.shortLabel} is probing your proposal for weak spots…
                  </div>
                )}
              </div>

              {latestBuyer && !mutation.isPending && (
                <div className="rounded-md border border-risk-low/25 bg-risk-low-soft/45 p-3.5 text-xs">
                  <p className="flex items-center gap-1.5 font-semibold text-risk-low">
                    <Sparkles className="size-3.5" /> DealRoom Coach Hint
                  </p>
                  <p className="mt-1 leading-relaxed text-foreground/90">{latestBuyer.coachingHint}</p>
                  {buyerTurns < MAX_TURNS && (
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-border bg-card px-3 py-2">
                      <p className="min-w-0 flex-1 italic text-muted-foreground">“{latestBuyer.suggestedCounter}”</p>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 shrink-0 text-xs"
                        onClick={() => sendReply(latestBuyer.suggestedCounter)}
                      >
                        Send Counter
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {buyerTurns < MAX_TURNS ? (
                <form
                  className="flex gap-2 pt-1"
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendReply(draft);
                  }}
                >
                  <Input
                    value={draft}
                    disabled={mutation.isPending}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Type your response to defend your scope or pricing…"
                    maxLength={1000}
                  />
                  <Button type="submit" disabled={!draft.trim() || mutation.isPending}>
                    <Send /> Reply
                  </Button>
                </form>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/30 px-4 py-3 text-xs">
                  <span className="font-medium text-foreground">
                    3-turn sparring complete. Toggle clauses in Buyer Audit and re-test anytime.
                  </span>
                  <Button type="button" size="sm" variant="outline" onClick={() => startOrReset()}>
                    <RotateCcw className="size-3.5" /> Run Again
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </Panel>
    </div>
  );
}
