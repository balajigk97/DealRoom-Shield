import { ArrowRight, ChevronDown, ChevronUp, Cpu, ShieldAlert, Scale, FileCheck2 } from "lucide-react";
import { useState } from "react";
import type { AgentStageTrace, BuyerPersona } from "@/lib/dealroom/types";
import { getPersonaMeta } from "@/lib/dealroom/types";
import { cn } from "@/lib/utils";

interface Props {
  trace: AgentStageTrace[];
  source: "ai" | "local";
  persona: BuyerPersona;
}

function StageIcon({ id }: { id: AgentStageTrace["id"] }) {
  if (id === "architect") return <FileCheck2 className="size-3.5 text-primary" />;
  if (id === "red_teamer") return <ShieldAlert className="size-3.5 text-risk-high" />;
  return <Scale className="size-3.5 text-risk-low" />;
}

function formatMs(ms: number): string {
  if (ms >= 1000) return `${(ms / 1000).toFixed(1)}s`;
  return `${ms}ms`;
}

export function AgentTraceBar({ trace, source, persona }: Props) {
  const [open, setOpen] = useState(false);
  const totalMs = trace.reduce((sum, stage) => sum + stage.durationMs, 0);
  const personaMeta = getPersonaMeta(persona);

  if (trace.length === 0) return null;

  return (
    <div className="mb-4 rounded-lg border border-border bg-card shadow-xs">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-left transition-colors hover:bg-accent/50"
      >
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-sm bg-primary/10 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
            <Cpu className="size-3" />
            3-Agent Pipeline
          </span>
          <span className="hidden items-center gap-1.5 text-muted-foreground sm:inline-flex">
            {trace.map((stage, i) => (
              <span key={stage.id} className="inline-flex items-center gap-1.5">
                <span className="font-medium text-foreground">{stage.name}</span>
                <span className="font-mono text-[11px] text-muted-foreground">({formatMs(stage.durationMs)})</span>
                {i < trace.length - 1 && <ArrowRight className="size-3 text-muted-foreground/60" />}
              </span>
            ))}
          </span>
          <span className="text-muted-foreground sm:hidden">
            {personaMeta.shortLabel} Audit · {formatMs(totalMs)}
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
          <span
            className={cn(
              "rounded-sm px-1.5 py-0.5",
              source === "ai" ? "bg-risk-low-soft text-risk-low" : "bg-muted text-muted-foreground",
            )}
          >
            {source === "ai" ? "AI Orchestrated" : "Local Engine"}
          </span>
          {open ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
        </div>
      </button>

      {open && (
        <div className="grid gap-3 border-t border-border px-4 py-3.5 sm:grid-cols-3">
          {trace.map((stage, index) => (
            <div key={stage.id} className="rounded-md border border-border bg-background/70 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <StageIcon id={stage.id} />
                  <span className="text-xs font-semibold">
                    {index + 1}. {stage.name}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-muted-foreground">{formatMs(stage.durationMs)}</span>
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">{stage.role}</p>
              <p className="mt-2 text-xs leading-relaxed text-foreground">{stage.summary}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
