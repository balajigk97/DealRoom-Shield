import { ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import type { Analysis, Trap } from "@/lib/dealroom/types";
import { Bullets, Eyebrow, Marked, Panel } from "./bits";

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="border-t border-border px-5 py-5 first:border-t-0 sm:px-6">
      <Eyebrow className="mb-3">{title}</Eyebrow>
      {children}
    </div>
  );
}

export function ProposalPane({ analysis, clauses }: { analysis: Analysis; clauses: Trap[] }) {
  const p = analysis.proposal;
  return (
    <Panel>
      <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
        <h2 className="text-lg font-semibold tracking-tight">Scoped Proposal</h2>
        <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Draft</span>
      </header>
      <Block title="Executive Summary">
        <p className="text-sm leading-relaxed">
          <Marked text={p.executiveSummary} />
        </p>
      </Block>
      <Block title="In-Scope Deliverables">
        <Bullets items={p.inScope} />
      </Block>
      <Block title="Explicit Out-of-Scope Exclusions">
        <Bullets items={p.outOfScope} />
      </Block>
      {clauses.length > 0 && (
        <div className="border-t border-risk-low/25 bg-risk-low-soft/50 px-5 py-5 sm:px-6" data-testid="protective-clauses">
          <Eyebrow className="mb-3 flex items-center gap-1.5 text-risk-low">
            <ShieldCheck className="size-3.5" /> Protective Clauses
          </Eyebrow>
          <ul className="space-y-2.5">
            {clauses.map((c) => (
              <li key={c.id} className="animate-clause-in rounded-md border border-risk-low/25 bg-card p-3 text-sm leading-relaxed">
                <span className="font-semibold">{c.clauseTitle}. </span>
                <Marked text={c.clause} />
              </li>
            ))}
          </ul>
        </div>
      )}
      <Block title="Timeline & Milestones">
        <ol className="divide-y divide-border rounded-md border border-border">
          {p.milestones.map((m) => (
            <li key={m.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-2.5 text-sm">
              <span className="min-w-0">{m.label}</span>
              <span className="text-right font-medium">
                <Marked text={m.when} />
              </span>
            </li>
          ))}
        </ol>
      </Block>
      <Block title="Investment Summary">
        <Bullets items={p.investment} />
      </Block>
      <Block title="Assumptions">
        <Bullets items={p.assumptions} />
      </Block>
    </Panel>
  );
}
