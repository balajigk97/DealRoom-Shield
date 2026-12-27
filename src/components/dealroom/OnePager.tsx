import { Copy, FileDown, FileText, Loader2, Printer, ShieldCheck } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { computeExposure, formatCurrency, riskLevel } from "@/lib/dealroom/risk";
import type { Analysis, Trap } from "@/lib/dealroom/types";
import { Bullets, Eyebrow, Marked, RiskBadge } from "./bits";

interface Props {
  analysis: Analysis;
  clauses: Trap[];
  score: number;
  baseScore: number;
  resolvedGapCount: number;
  consultant: string;
  onCopy?: () => void;
  onCopyMarkdown?: () => void;
  onDownloadDocx?: () => Promise<void>;
  onPrint?: () => void;
}

function Cell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="break-inside-avoid">
      <Eyebrow className="mb-2">{title}</Eyebrow>
      {children}
    </div>
  );
}

export function OnePager({
  analysis,
  clauses,
  score,
  baseScore,
  resolvedGapCount,
  consultant,
  onCopy,
  onCopyMarkdown,
  onDownloadDocx,
  onPrint,
}: Props) {
  const [exportingDocx, setExportingDocx] = useState(false);
  const p = analysis.proposal;
  const activeIds = clauses.map((c) => c.id);
  const exposure = computeExposure(analysis.detectedBudget, analysis.audit.traps, activeIds);
  const scoreDrop = baseScore - score;

  const handleDocx = async () => {
    if (!onDownloadDocx || exportingDocx) return;
    setExportingDocx(true);
    try {
      await onDownloadDocx();
    } finally {
      setExportingDocx(false);
    }
  };

  return (
    <article className="mx-auto max-w-3xl rounded-lg border border-border bg-card shadow-card print:max-w-none print:border-0 print:shadow-none">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4 border-b-2 border-primary px-5 py-5 sm:px-8">
        <div className="min-w-0">
          <Eyebrow>Executive One-Pager</Eyebrow>
          <h2 className="mt-1 truncate text-2xl font-semibold tracking-tight">{consultant || "Proposal Summary"}</h2>
          {(scoreDrop > 0 || resolvedGapCount > 0) && (
            <p className="mt-2 inline-flex flex-wrap items-center gap-1.5 rounded-sm bg-risk-low-soft px-2 py-0.5 font-mono text-[11px] font-medium text-risk-low print:hidden">
              <ShieldCheck className="size-3.5" />
              Shielded: Risk {baseScore} → {score}
              {clauses.length > 0 ? ` · ${clauses.length} clauses` : ""}
              {resolvedGapCount > 0 ? ` · ${resolvedGapCount} gaps resolved` : ""}
              {exposure && exposure.protectedHigh > 0
                ? ` · ${formatCurrency(exposure.protectedLow)}–${formatCurrency(exposure.protectedHigh)} protected`
                : ""}
            </p>
          )}
        </div>
        <div className="text-right">
          <Eyebrow>Deal risk</Eyebrow>
          <div className="mt-1 flex items-center justify-end gap-2">
            <span className="font-mono text-2xl font-semibold tabular-nums">{score}</span>
            <RiskBadge level={riskLevel(score)} />
          </div>
        </div>
      </header>

      <div className="space-y-6 px-5 py-6 sm:px-8">
        <Cell title="Summary">
          <p className="text-sm leading-relaxed">
            <Marked text={p.executiveSummary} />
          </p>
        </Cell>
        <div className="grid gap-6 sm:grid-cols-2 print:grid-cols-2">
          <Cell title="In scope">
            <Bullets items={p.inScope} />
          </Cell>
          <Cell title="Out of scope">
            <Bullets items={p.outOfScope} />
          </Cell>
          <Cell title="Timeline">
            <Bullets items={p.milestones.map((m) => `${m.label}: ${m.when}`)} />
          </Cell>
          <Cell title="Investment">
            <Bullets items={p.investment} />
          </Cell>
        </div>
        <Cell title="Assumptions">
          <Bullets items={p.assumptions} />
        </Cell>
        {clauses.length > 0 && (
          <Cell title="Protective clauses">
            <Bullets items={clauses.map((c) => `${c.clauseTitle}. ${c.clause}`)} />
          </Cell>
        )}
      </div>

      {onCopy && onPrint && (
        <footer className="flex flex-wrap justify-end gap-2 border-t border-border px-5 py-4 sm:px-8 print:hidden">
          <Button variant="outline" size="sm" onClick={onCopy}>
            <Copy /> Copy Text
          </Button>
          {onCopyMarkdown && (
            <Button variant="outline" size="sm" onClick={onCopyMarkdown}>
              <FileText /> Copy Markdown
            </Button>
          )}
          {onDownloadDocx && (
            <Button variant="outline" size="sm" disabled={exportingDocx} onClick={() => void handleDocx()}>
              {exportingDocx ? <Loader2 className="animate-spin" /> : <FileDown />} Download .docx
            </Button>
          )}
          <Button size="sm" onClick={onPrint}>
            <Printer /> Print / Save PDF
          </Button>
        </footer>
      )}
    </article>
  );
}
