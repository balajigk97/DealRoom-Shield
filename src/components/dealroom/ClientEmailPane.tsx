import { Check, Copy, Mail, HelpCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { buildCoverEmail, type EmailTone } from "@/lib/dealroom/format";
import type { Analysis, Trap } from "@/lib/dealroom/types";
import { cn } from "@/lib/utils";
import { Eyebrow, Panel } from "./bits";

interface Props {
  analysis: Analysis;
  clauses: Trap[];
  consultant: string;
  unresolvedGapLabels: string[];
}

const TONES: { id: EmailTone; label: string; hint: string }[] = [
  { id: "collaborative", label: "Collaborative", hint: "Warm & partner-focused" },
  { id: "firm", label: "Firm", hint: "Clear boundaries, zero wiggle room" },
  { id: "executive", label: "Executive", hint: "Short & scannable for C-suite" },
];

export function ClientEmailPane({ analysis, clauses, consultant, unresolvedGapLabels }: Props) {
  const [tone, setTone] = useState<EmailTone>("collaborative");
  const generated = buildCoverEmail(analysis, clauses, consultant, tone, unresolvedGapLabels);
  const [customSubject, setCustomSubject] = useState<Record<string, string>>({});
  const [customBody, setCustomBody] = useState<Record<string, string>>({});
  const [copiedEmail, setCopiedEmail] = useState(false);

  const subjectKey = `${tone}:${clauses.length}:${unresolvedGapLabels.length}`;
  const subject = customSubject[subjectKey] ?? generated.subject;
  const body = customBody[subjectKey] ?? generated.body;

  const copyEmail = () => {
    navigator.clipboard
      .writeText(`Subject: ${subject}\n\n${body}`)
      .then(() => {
        setCopiedEmail(true);
        toast.success("Cover email copied to clipboard");
        setTimeout(() => setCopiedEmail(false), 1800);
      })
      .catch(() => toast.error("Copy was blocked by the browser."));
  };

  const copyQuestions = () => {
    const formatted = generated.questions.map((q, i) => `${i + 1}. ${q}`).join("\n");
    navigator.clipboard
      .writeText(formatted)
      .then(() => toast.success("Pre-kickoff questions copied"))
      .catch(() => toast.error("Copy was blocked by the browser."));
  };

  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <Panel className="overflow-hidden">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2">
            <Mail className="size-4 text-primary" />
            <h2 className="text-base font-semibold tracking-tight">Send-Ready Cover Email</h2>
          </div>
          <div className="inline-flex rounded-md border border-border bg-background p-0.5">
            {TONES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTone(t.id)}
                title={t.hint}
                className={cn(
                  "rounded-sm px-2.5 py-1 text-xs font-medium transition-colors",
                  tone === t.id
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </header>

        <div className="space-y-4 px-5 py-5 sm:px-6">
          <div>
            <Label htmlFor="email-subject" className="text-xs text-muted-foreground">
              Subject line
            </Label>
            <Input
              id="email-subject"
              value={subject}
              onChange={(e) => setCustomSubject((prev) => ({ ...prev, [subjectKey]: e.target.value }))}
              className="mt-1.5 text-sm font-medium"
            />
          </div>
          <div>
            <Label htmlFor="email-body" className="text-xs text-muted-foreground">
              Email body (editable)
            </Label>
            <Textarea
              id="email-body"
              value={body}
              onChange={(e) => setCustomBody((prev) => ({ ...prev, [subjectKey]: e.target.value }))}
              className="mt-1.5 min-h-72 resize-y text-sm leading-relaxed"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-xs text-muted-foreground">
              Frames {clauses.length} active protective {clauses.length === 1 ? "clause" : "clauses"} diplomatically.
            </p>
            <Button onClick={copyEmail}>
              {copiedEmail ? <Check /> : <Copy />}
              {copiedEmail ? "Copied" : "Copy Email"}
            </Button>
          </div>
        </div>
      </Panel>

      <Panel className="h-fit overflow-hidden">
        <header className="flex items-center justify-between gap-2 border-b border-border px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2">
            <HelpCircle className="size-4 text-risk-medium" />
            <Eyebrow className="text-foreground">Pre-Kickoff Questions</Eyebrow>
          </div>
          <span className="font-mono text-[11px] text-muted-foreground">{generated.questions.length} items</span>
        </header>
        <div className="px-5 py-5 sm:px-6">
          {generated.questions.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              All core placeholders are resolved — no open clarification questions remaining!
            </p>
          ) : (
            <>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Ask these before locking your final fixed fee or start date. Derived from your audit&apos;s missing
                assumptions and unresolved placeholders.
              </p>
              <ol className="mt-4 space-y-3">
                {generated.questions.map((q, i) => (
                  <li key={q} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2.5 text-sm leading-relaxed">
                    <span className="font-mono text-xs font-semibold text-muted-foreground">0{i + 1}</span>
                    <span>{q}</span>
                  </li>
                ))}
              </ol>
              <Button variant="outline" size="sm" className="mt-5 w-full" onClick={copyQuestions}>
                <Copy /> Copy Questions Checklist
              </Button>
            </>
          )}
        </div>
      </Panel>
    </div>
  );
}
