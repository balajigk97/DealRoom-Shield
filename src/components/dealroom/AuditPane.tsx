import { ArrowDown } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { formatTrapExposure, riskLevel } from "@/lib/dealroom/risk";
import { getPersonaMeta, type Analysis } from "@/lib/dealroom/types";
import { cn } from "@/lib/utils";
import { BAR_TONE, Eyebrow, Panel, RiskBadge } from "./bits";
import { RiskAnalytics } from "./RiskAnalytics";

interface Props {
  analysis: Analysis;
  score: number;
  activeIds: string[];
  resolvedGapCount: number;
  highlightedTrapId: string | null;
  onToggle: (id: string, on: boolean) => void;
}

export function AuditPane({
  analysis,
  score,
  activeIds,
  resolvedGapCount,
  highlightedTrapId,
  onToggle,
}: Props) {
  const { audit } = analysis;
  const level = riskLevel(score);
  const drop = audit.riskScore - score;
  const personaMeta = getPersonaMeta(analysis.persona);

  return (
    <div className="space-y-4">
      <Panel className="overflow-hidden">
        <div className="bg-ink px-5 py-5 text-ink-foreground sm:px-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                Hostile Buyer Audit · {personaMeta.shortLabel}
              </p>
              <h2 className="mt-1 text-lg font-semibold tracking-tight">Overall Deal Risk Score</h2>
            </div>
            <RiskBadge level={level} suffix="risk" />
          </div>
          <div className="mt-4 flex items-end gap-3">
            <span
              className="font-mono text-6xl font-semibold leading-none tabular-nums"
              data-testid="risk-score"
              aria-live="polite"
            >
              {score}
            </span>
            <span className="pb-1 font-mono text-sm text-ink-muted">/ 100</span>
            {drop > 0 && (
              <span className="mb-1 ml-auto inline-flex items-center gap-1 rounded-sm bg-risk-low-soft px-2 py-1 font-mono text-xs font-semibold text-risk-low">
                <ArrowDown className="size-3.5" />
                {drop} from {audit.riskScore}
              </span>
            )}
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-ink-line">
            <div
              className={cn("h-full rounded-full transition-all duration-500 ease-out", BAR_TONE[level])}
              style={{ width: `${score}%` }}
            />
          </div>
          <p className="mt-3 text-xs text-ink-muted">
            Switch on protective clauses below or click amber placeholders in the proposal to drop your risk.
          </p>
        </div>
      </Panel>

      <RiskAnalytics
        baseScore={audit.riskScore}
        budget={analysis.detectedBudget}
        traps={audit.traps}
        activeIds={activeIds}
        resolvedGapCount={resolvedGapCount}
      />

      <Panel>
        <header className="border-b border-border px-5 py-4 sm:px-6">
          <Eyebrow>Scope-Creep Traps</Eyebrow>
        </header>
        <ul className="divide-y divide-border">
          {audit.traps.map((trap, i) => {
            const on = activeIds.includes(trap.id);
            const focused = highlightedTrapId === trap.id;
            return (
              <li
                key={trap.id}
                id={`audit-${trap.id}`}
                className={cn(
                  "scroll-mt-24 px-5 py-5 transition-colors sm:px-6",
                  focused && "bg-risk-medium-soft/45",
                )}
              >
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold">
                      <span className="mr-2 font-mono text-muted-foreground">0{i + 1}</span>
                      {trap.area}
                    </h3>
                    <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                      {on ? (
                        <span className="text-risk-low">Exposure shielded · {formatTrapExposure(analysis.detectedBudget, trap)}</span>
                      ) : (
                        <span className="text-risk-high">{formatTrapExposure(analysis.detectedBudget, trap)}</span>
                      )}
                    </p>
                  </div>
                  <RiskBadge level={trap.severity} />
                </div>
                <blockquote className="mt-3 border-l-2 border-primary/40 bg-muted/60 px-3 py-2 text-sm italic leading-relaxed text-foreground/80">
                  “{trap.quote}”
                </blockquote>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{trap.danger}</p>
                <div
                  className={cn(
                    "mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border px-3 py-2.5 transition-colors",
                    on ? "border-risk-low/30 bg-risk-low-soft/60" : "border-border bg-card",
                  )}
                >
                  <Label htmlFor={trap.id} className="min-w-0 cursor-pointer text-sm font-medium leading-snug">
                    Inject Protective Clause
                    <span className="block text-xs font-normal text-muted-foreground">{trap.clauseTitle}</span>
                  </Label>
                  <Switch id={trap.id} checked={on} onCheckedChange={(v) => onToggle(trap.id, v)} />
                </div>
              </li>
            );
          })}
        </ul>
      </Panel>

      <Panel>
        <header className="border-b border-border px-5 py-4 sm:px-6">
          <Eyebrow>Missing Assumptions</Eyebrow>
        </header>
        <ul className="divide-y divide-border">
          {audit.missingAssumptions.map((m) => (
            <li key={m.title} className="px-5 py-4 sm:px-6">
              <h3 className="text-sm font-semibold">{m.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{m.impact}</p>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel>
        <header className="border-b border-border px-5 py-4 sm:px-6">
          <Eyebrow>Likely {personaMeta.shortLabel} Objections</Eyebrow>
        </header>
        <ul className="divide-y divide-border">
          {audit.objections.map((o) => (
            <li key={o.objection} className="px-5 py-4 sm:px-6">
              <p className="text-sm font-semibold leading-relaxed">“{o.objection}”</p>
              <p className="mt-2 text-sm leading-relaxed">
                <span className="mr-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-risk-low">
                  Rebuttal
                </span>
                {o.rebuttal}
              </p>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
