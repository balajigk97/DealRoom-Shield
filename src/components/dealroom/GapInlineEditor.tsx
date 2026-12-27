import { Check, Pencil, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { GapSlot } from "@/lib/dealroom/gaps";
import { TBC } from "@/lib/dealroom/types";

interface PillProps {
  slot: GapSlot;
  onResolve: (key: string, value: string) => void;
}

function GapPill({ slot, onResolve }: PillProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(slot.value);
  const isResolved = slot.value.trim().length > 0;

  const commit = (val: string) => {
    onResolve(slot.key, val.trim());
    setDraft(val.trim());
    setOpen(false);
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setDraft(slot.value);
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          title={isResolved ? `Edit resolved ${slot.label}` : `Click to fill ${slot.label}`}
          className={
            isResolved
              ? "inline-flex items-center gap-1 rounded-sm border border-risk-low/30 bg-risk-low-soft px-1.5 py-0.5 font-mono text-[0.85em] font-medium text-risk-low transition-colors hover:bg-risk-low-soft/80"
              : "inline-flex items-center gap-1 rounded-sm border border-risk-medium/30 bg-risk-medium-soft px-1.5 py-0.5 font-mono text-[0.85em] font-medium text-risk-medium transition-colors hover:bg-risk-medium-soft/80"
          }
        >
          {isResolved ? <Check className="size-3 shrink-0" /> : <Pencil className="size-2.5 shrink-0" />}
          <span>{isResolved ? slot.value : TBC}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-3">
        <p className="text-xs font-semibold text-foreground">{slot.label}</p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          Replaces this placeholder across the proposal, one-pager, and exports (-3 risk pts).
        </p>
        <form
          className="mt-2.5 flex gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            commit(draft);
          }}
        >
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Type exact value…"
            className="h-8 text-xs"
            maxLength={120}
          />
          <Button type="submit" size="sm" className="h-8 px-2.5 text-xs">
            Save
          </Button>
        </form>
        {slot.presets.length > 0 && (
          <div className="mt-2.5">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Quick fill
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {slot.presets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => commit(preset)}
                  className="rounded-sm border border-border bg-background px-2 py-1 text-[11px] text-foreground transition-colors hover:bg-accent"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        )}
        {isResolved && (
          <button
            type="button"
            onClick={() => commit("")}
            className="mt-2.5 inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="size-3" /> Reset to {TBC}
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}

interface TextProps {
  text: string;
  prefix: string;
  slotsByKey: Map<string, GapSlot>;
  onResolve: (key: string, value: string) => void;
}

/** Renders text where every [To be confirmed] occurrence becomes an inline interactive gap editor. */
export function InteractiveMarked({ text, prefix, slotsByKey, onResolve }: TextProps) {
  const parts = text.split(TBC);
  if (parts.length <= 1) return <>{text}</>;

  return (
    <>
      {parts.map((part, i) => {
        const key = `${prefix}:${i}`;
        const slot = slotsByKey.get(key);
        return (
          <span key={`${prefix}-seg-${i}`}>
            {part}
            {i < parts.length - 1 &&
              (slot ? (
                <GapPill slot={slot} onResolve={onResolve} />
              ) : (
                <mark className="rounded-sm bg-risk-medium-soft px-1 font-mono text-[0.85em] font-medium text-risk-medium">
                  {TBC}
                </mark>
              ))}
          </span>
        );
      })}
    </>
  );
}
