import { DollarSign, ShieldCheck, TrendingDown } from "lucide-react";
import { computeExposure, computeRiskBreakdown, formatCurrency, LEVEL_LABEL } from "@/lib/dealroom/risk";
import type { Trap } from "@/lib/dealroom/types";
import { cn } from "@/lib/utils";
import { BAR_TONE, Eyebrow, Panel } from "./bits";

interface Props {
  baseScore: number;
  budget: number | null;
  traps: Trap[];
  activeIds: string[];
  resolvedGapCount: number;
}

export function RiskAnalytics({ baseScore, budget, traps, activeIds, resolvedGapCount }: Props) {
  const exposure = computeExposure(budget, traps, activeIds);
  const axes = computeRiskBreakdown(baseScore, traps, activeIds, resolvedGapCount);

  return (
    <Panel className="overflow-hidden">
      {exposure && (
        <div className="border-b border-border bg-muted/40 px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Eyebrow className="flex items-center gap-1.5">
              <DollarSign className="size-3.5 text-risk-high" />
              Estimated Margin at Risk
            </Eyebrow>
            <span className="font-mono text-[11px] text-muted-foreground">
              Benchmark on {formatCurrency(exposure.budget)} deal
            </span>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="rounded-md border border-border bg-card p-3">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Unshielded Exposure
              </p>
              <p
                className={cn(
                  "mt-1 font-mono text-xl font-semibold tabular-nums",
                  exposure.remainingHigh > 0 ? "text-risk-high" : "text-risk-low",
                )}
                data-testid="unshielded-exposure"
              >
                {exposure.remainingHigh === 0
                  ? "$0"
                  : `${formatCurrency(exposure.remainingLow)}–${formatCurrency(exposure.remainingHigh)}`}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {exposure.remainingHigh === 0
                  ? "All flagged traps are covered by clauses."
                  : "Estimated unpaid scope creep if sent as-is."}
              </p>
            </div>

            <div className="rounded-md border border-risk-low/25 bg-risk-low-soft/45 p-3">
              <p className="flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-risk-low">
                {exposure.protectedHigh > 0 ? (
                  <ShieldCheck className="size-3.5" />
                ) : (
                  <TrendingDown className="size-3.5" />
                )}
                Protected Margin
              </p>
              <p
                className="mt-1 font-mono text-xl font-semibold tabular-nums text-risk-low"
                data-testid="protected-margin"
              >
                {exposure.protectedHigh === 0
                  ? "$0"
                  : `${formatCurrency(exposure.protectedLow)}–${formatCurrency(exposure.protectedHigh)}`}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {exposure.protectedHigh === 0
                  ? "Toggle clauses below to protect your margin."
                  : `Down from ${formatCurrency(exposure.totalLow)}–${formatCurrency(exposure.totalHigh)} initial exposure.`}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="px-5 py-4 sm:px-6">
        <div className="flex items-center justify-between gap-2">
          <Eyebrow>4-Axis Risk Breakdown</Eyebrow>
          {resolvedGapCount > 0 && (
            <span className="font-mono text-[11px] text-risk-low">
              {resolvedGapCount} {resolvedGapCount === 1 ? "gap" : "gaps"} finalized
            </span>
          )}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {axes.map((axis) => (
            <div key={axis.dimension} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-foreground">{axis.label}</span>
                <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                  {axis.score} · {LEVEL_LABEL[axis.level]}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn("h-full rounded-full transition-all duration-500 ease-out", BAR_TONE[axis.level])}
                  style={{ width: `${axis.score}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </Panel>
  );
}
