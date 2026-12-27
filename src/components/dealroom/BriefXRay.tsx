import { ChevronDown, ChevronUp, ScanSearch, ShieldCheck } from "lucide-react";
import { useState } from "react";
import type { Trap } from "@/lib/dealroom/types";
import { cn } from "@/lib/utils";
import { Eyebrow, Panel } from "./bits";

interface Props {
  brief: string;
  traps: Trap[];
  activeIds: string[];
  onSelectTrap: (trapId: string) => void;
}

interface Segment {
  text: string;
  trap?: Trap;
  trapIndex?: number;
}

function buildXRaySegments(brief: string, traps: Trap[]): { segments: Segment[]; matchedCount: number } {
  const lowerBrief = brief.toLowerCase();
  const spans: { start: number; end: number; trap: Trap; trapIndex: number }[] = [];

  traps.forEach((trap, trapIndex) => {
    const cleanQuote = trap.quote.replace(/…$/, "").trim();
    if (!cleanQuote || cleanQuote.toLowerCase() === "not addressed in the brief" || cleanQuote.length < 8) return;

    let idx = lowerBrief.indexOf(cleanQuote.toLowerCase());
    let matchLen = cleanQuote.length;

    if (idx === -1 && cleanQuote.length > 32) {
      const partial = cleanQuote.slice(0, 32).toLowerCase();
      idx = lowerBrief.indexOf(partial);
      matchLen = partial.length;
    }

    if (idx === -1) return;
    const end = idx + matchLen;
    const overlaps = spans.some((s) => idx < s.end && end > s.start);
    if (!overlaps) {
      spans.push({ start: idx, end, trap, trapIndex });
    }
  });

  const ordered = spans.toSorted((a, b) => a.start - b.start);
  const segments: Segment[] = [];
  let cursor = 0;

  for (const span of ordered) {
    if (span.start > cursor) {
      segments.push({ text: brief.slice(cursor, span.start) });
    }
    segments.push({
      text: brief.slice(span.start, span.end),
      trap: span.trap,
      trapIndex: span.trapIndex,
    });
    cursor = span.end;
  }

  if (cursor < brief.length) {
    segments.push({ text: brief.slice(cursor) });
  }

  return { segments, matchedCount: ordered.length };
}

export function BriefXRay({ brief, traps, activeIds, onSelectTrap }: Props) {
  const [open, setOpen] = useState(true);
  const { segments, matchedCount } = buildXRaySegments(brief, traps);
  const shieldedCount = traps.filter((t) => activeIds.includes(t.id)).length;

  return (
    <Panel className="mb-6 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-accent/40 sm:px-6"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <ScanSearch className="size-4 text-primary" />
          <Eyebrow className="text-foreground">Brief X-Ray</Eyebrow>
          <span className="text-xs text-muted-foreground">
            {matchedCount > 0
              ? `${matchedCount} risky ${matchedCount === 1 ? "phrase" : "phrases"} grounded in your brief · click any highlight to inspect`
              : "Click a trap pill to jump to its audit card"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "rounded-sm px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider",
              shieldedCount === traps.length
                ? "bg-risk-low-soft text-risk-low"
                : "bg-risk-high-soft text-risk-high",
            )}
          >
            {shieldedCount}/{traps.length} shielded
          </span>
          {open ? <ChevronUp className="size-4 text-muted-foreground" /> : <ChevronDown className="size-4 text-muted-foreground" />}
        </div>
      </button>

      {open && (
        <div className="border-t border-border px-5 py-4 sm:px-6">
          <div className="mb-3 flex flex-wrap gap-2">
            {traps.map((trap, i) => {
              const on = activeIds.includes(trap.id);
              return (
                <button
                  key={trap.id}
                  type="button"
                  onClick={() => onSelectTrap(trap.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-xs font-medium transition-colors",
                    on
                      ? "border-risk-low/30 bg-risk-low-soft text-risk-low hover:bg-risk-low-soft/80"
                      : "border-risk-high/25 bg-risk-high-soft text-risk-high hover:bg-risk-high-soft/80",
                  )}
                >
                  <span className="font-mono text-[10px]">0{i + 1}</span>
                  <span>{trap.area}</span>
                  {on && <ShieldCheck className="size-3.5" />}
                </button>
              );
            })}
          </div>

          <div className="max-h-56 overflow-y-auto rounded-md border border-border bg-background/70 p-4 text-sm leading-relaxed whitespace-pre-wrap text-foreground/90">
            {segments.map((seg, i) => {
              if (!seg.trap) {
                return <span key={`plain-${i}`}>{seg.text}</span>;
              }
              const trap = seg.trap;
              const on = activeIds.includes(trap.id);
              return (
                <button
                  key={`trap-${trap.id}-${i}`}
                  type="button"
                  onClick={() => onSelectTrap(trap.id)}
                  title={on ? `Shielded by ${trap.clauseTitle}` : `Exposed trap: ${trap.area}`}
                  className={cn(
                    "mx-0.5 inline rounded-sm px-1 py-0.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                    on
                      ? "bg-risk-low-soft text-risk-low decoration-risk-low/40 hover:bg-risk-low-soft/80"
                      : "bg-risk-high-soft text-risk-high underline decoration-risk-high/50 decoration-wavy underline-offset-2 hover:bg-risk-high-soft/80",
                  )}
                >
                  <span className="mr-1 inline-flex items-center gap-0.5 rounded-xs bg-card/80 px-1 font-mono text-[10px] font-semibold">
                    {on ? <ShieldCheck className="size-3" /> : `0${(seg.trapIndex ?? 0) + 1}`}
                  </span>
                  {seg.text}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </Panel>
  );
}
