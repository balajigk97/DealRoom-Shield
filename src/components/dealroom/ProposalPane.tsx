import { CheckCircle2, PencilLine, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { extractGapSlots, type GapSlot } from "@/lib/dealroom/gaps";
import type { Analysis, Trap } from "@/lib/dealroom/types";
import { Eyebrow, Panel } from "./bits";
import { InteractiveMarked } from "./GapInlineEditor";

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="border-t border-border px-5 py-5 first:border-t-0 sm:px-6">
      <Eyebrow className="mb-3">{title}</Eyebrow>
      {children}
    </div>
  );
}

interface BulletListProps {
  items: string[];
  prefix: string;
  slotsByKey: Map<string, GapSlot>;
  onResolveGap: (key: string, value: string) => void;
}

function InteractiveBullets({ items, prefix, slotsByKey, onResolveGap }: BulletListProps) {
  return (
    <ul className="space-y-2">
      {items.map((item, i) => (
        <li key={`${prefix}-${i}`} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2.5 text-sm leading-relaxed">
          <span className="mt-2 size-1.5 rounded-full bg-primary/60" />
          <span>
            <InteractiveMarked
              text={item}
              prefix={`${prefix}:${i}`}
              slotsByKey={slotsByKey}
              onResolve={onResolveGap}
            />
          </span>
        </li>
      ))}
    </ul>
  );
}

interface Props {
  analysis: Analysis;
  clauses: Trap[];
  resolvedGaps: Record<string, string>;
  onResolveGap: (key: string, value: string) => void;
}

export function ProposalPane({ analysis, clauses, resolvedGaps, onResolveGap }: Props) {
  const p = analysis.proposal;
  const slots = extractGapSlots(p, clauses, resolvedGaps);
  const slotsByKey = new Map(slots.map((s) => [s.key, s]));
  const openCount = slots.filter((s) => !s.value).length;
  const resolvedCount = slots.length - openCount;

  return (
    <Panel>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4 sm:px-6">
        <h2 className="text-lg font-semibold tracking-tight">Scoped Proposal</h2>
        <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
          {openCount === 0 && slots.length > 0 ? "Finalized" : "Interactive Draft"}
        </span>
      </header>

      {slots.length > 0 && (
        <div
          className={
            openCount === 0
              ? "flex flex-wrap items-center justify-between gap-2 border-b border-risk-low/25 bg-risk-low-soft/50 px-5 py-2.5 text-xs text-risk-low sm:px-6"
              : "flex flex-wrap items-center justify-between gap-2 border-b border-risk-medium/25 bg-risk-medium-soft/60 px-5 py-2.5 text-xs text-risk-medium sm:px-6"
          }
        >
          <span className="flex items-center gap-1.5 font-medium">
            {openCount === 0 ? (
              <>
                <CheckCircle2 className="size-3.5 shrink-0" />
                All {slots.length} placeholders finalized
              </>
            ) : (
              <>
                <PencilLine className="size-3.5 shrink-0" />
                {openCount} open {openCount === 1 ? "gap" : "gaps"} — click any amber tag to fill in (-3 risk pts each)
              </>
            )}
          </span>
          {resolvedCount > 0 && openCount > 0 && (
            <span className="font-mono text-[11px] text-risk-low">
              {resolvedCount}/{slots.length} done
            </span>
          )}
        </div>
      )}

      <Block title="Executive Summary">
        <p className="text-sm leading-relaxed">
          <InteractiveMarked
            text={p.executiveSummary}
            prefix="summary"
            slotsByKey={slotsByKey}
            onResolve={onResolveGap}
          />
        </p>
      </Block>
      <Block title="In-Scope Deliverables">
        <InteractiveBullets items={p.inScope} prefix="inScope" slotsByKey={slotsByKey} onResolveGap={onResolveGap} />
      </Block>
      <Block title="Explicit Out-of-Scope Exclusions">
        <InteractiveBullets
          items={p.outOfScope}
          prefix="outOfScope"
          slotsByKey={slotsByKey}
          onResolveGap={onResolveGap}
        />
      </Block>
      {clauses.length > 0 && (
        <div
          className="border-t border-risk-low/25 bg-risk-low-soft/50 px-5 py-5 sm:px-6"
          data-testid="protective-clauses"
        >
          <Eyebrow className="mb-3 flex items-center gap-1.5 text-risk-low">
            <ShieldCheck className="size-3.5" /> Protective Clauses
          </Eyebrow>
          <ul className="space-y-2.5">
            {clauses.map((c) => (
              <li
                key={c.id}
                className="animate-clause-in rounded-md border border-risk-low/25 bg-card p-3 text-sm leading-relaxed"
              >
                <span className="font-semibold">{c.clauseTitle}. </span>
                <InteractiveMarked
                  text={c.clause}
                  prefix={`clause:${c.id}`}
                  slotsByKey={slotsByKey}
                  onResolve={onResolveGap}
                />
              </li>
            ))}
          </ul>
        </div>
      )}
      <Block title="Timeline & Milestones">
        <ol className="divide-y divide-border rounded-md border border-border">
          {p.milestones.map((m, i) => (
            <li key={m.label} className="grid gap-1 px-3 py-2.5 text-sm sm:grid-cols-2 sm:gap-4">
              <span className="min-w-0">{m.label}</span>
              <span className="min-w-0 font-medium sm:text-right">
                <InteractiveMarked
                  text={m.when}
                  prefix={`milestone:${i}`}
                  slotsByKey={slotsByKey}
                  onResolve={onResolveGap}
                />
              </span>
            </li>
          ))}
        </ol>
      </Block>
      <Block title="Investment Summary">
        <InteractiveBullets
          items={p.investment}
          prefix="investment"
          slotsByKey={slotsByKey}
          onResolveGap={onResolveGap}
        />
      </Block>
      <Block title="Assumptions">
        <InteractiveBullets
          items={p.assumptions}
          prefix="assumption"
          slotsByKey={slotsByKey}
          onResolveGap={onResolveGap}
        />
      </Block>
    </Panel>
  );
}
