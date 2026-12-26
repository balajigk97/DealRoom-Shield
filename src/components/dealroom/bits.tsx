import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { LEVEL_LABEL } from "@/lib/dealroom/risk";
import { TBC, type Severity } from "@/lib/dealroom/types";

const TONE: Record<Severity, string> = {
  high: "bg-risk-high-soft text-risk-high border-risk-high/25",
  medium: "bg-risk-medium-soft text-risk-medium border-risk-medium/25",
  low: "bg-risk-low-soft text-risk-low border-risk-low/25",
};

export const BAR_TONE: Record<Severity, string> = {
  high: "bg-risk-high",
  medium: "bg-risk-medium",
  low: "bg-risk-low",
};

export function RiskBadge({ level, suffix, className }: { level: Severity; suffix?: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-sm border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider",
        TONE[level],
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", BAR_TONE[level])} />
      {LEVEL_LABEL[level]}
      {suffix ? ` ${suffix}` : ""}
    </span>
  );
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground", className)}>
      {children}
    </p>
  );
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-lg border border-border bg-card shadow-card", className)}>{children}</section>
  );
}

/** Renders text with every "[To be confirmed]" marker highlighted. */
export function Marked({ text }: { text: string }) {
  const parts = text.split(TBC);
  return (
    <>
      {parts.map((part, i) => (
        // eslint-disable-next-line react/no-array-index-key
        <span key={i}>
          {part}
          {i < parts.length - 1 && (
            <mark className="rounded-sm bg-risk-medium-soft px-1 font-mono text-[0.85em] font-medium text-risk-medium">
              {TBC}
            </mark>
          )}
        </span>
      ))}
    </>
  );
}

export function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2.5 text-sm leading-relaxed">
          <span className="mt-2 size-1.5 rounded-full bg-primary/60" />
          <span>
            <Marked text={item} />
          </span>
        </li>
      ))}
    </ul>
  );
}
