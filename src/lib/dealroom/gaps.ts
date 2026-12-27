import { TBC, type Analysis, type Proposal, type Trap } from "./types";

export interface GapSlot {
  key: string;
  label: string;
  section: string;
  presets: string[];
  value: string;
}

function guessPresets(context: string): { label: string; presets: string[] } {
  const lower = context.toLowerCase();
  if (/payment|schedule|deposit|invoice/.test(lower)) {
    return {
      label: "Payment schedule",
      presets: ["50% upfront / 50% on final delivery", "40% kickoff / 30% review / 30% launch", "Net 15 on milestone"],
    };
  }
  if (/investment|total|budget|fee/.test(lower)) {
    return {
      label: "Total fee",
      presets: ["$15,000 fixed fee", "$25,000 fixed fee", "$40,000 fixed fee"],
    };
  }
  if (/revision|round/.test(lower)) {
    return {
      label: "Revision cap",
      presets: ["2", "3", "1"],
    };
  }
  if (/feedback|business day|turnaround/.test(lower)) {
    return {
      label: "Feedback turnaround",
      presets: ["3", "5", "2"],
    };
  }
  if (/kickoff|sign-off/.test(lower)) {
    return {
      label: "Kickoff target",
      presets: ["Week 1 (upon deposit)", "Within 5 business days of sign-off", "Monday next week"],
    };
  }
  if (/first review|review/.test(lower)) {
    return {
      label: "First review milestone",
      presets: ["Week 3", "2 weeks after kickoff", "Mid-project checkpoint"],
    };
  }
  if (/final delivery|delivery|timeline/.test(lower)) {
    return {
      label: "Final delivery date",
      presets: ["6 weeks from kickoff", "8 weeks from kickoff", "End of next month"],
    };
  }
  if (/support|retainer|maintenance/.test(lower)) {
    return {
      label: "Post-launch retainer",
      presets: ["$1,500/month retainer", "$175/hour as needed", "30-day bug-fix warranty only"],
    };
  }
  if (/consultant/.test(lower)) {
    return {
      label: "Consultant / agency",
      presets: ["Northbeam Studio", "Your Agency Name"],
    };
  }
  return {
    label: "Open detail",
    presets: ["Confirmed at kickoff", "Agreed in writing before start"],
  };
}

function countOccurrences(text: string): number {
  return text.split(TBC).length - 1;
}

/** Collect every [To be confirmed] occurrence across the proposal and active protective clauses. */
export function extractGapSlots(
  proposal: Proposal,
  clauses: Trap[],
  resolved: Record<string, string>,
): GapSlot[] {
  const slots: GapSlot[] = [];

  const pushFromText = (prefix: string, section: string, text: string, explicitLabel?: string) => {
    const count = countOccurrences(text);
    for (let idx = 0; idx < count; idx++) {
      const key = `${prefix}:${idx}`;
      const guessed = guessPresets(explicitLabel ? `${explicitLabel} ${text}` : text);
      slots.push({
        key,
        label: explicitLabel ?? guessed.label,
        section,
        presets: guessed.presets,
        value: resolved[key]?.trim() ?? "",
      });
    }
  };

  pushFromText("summary", "Executive Summary", proposal.executiveSummary);
  proposal.inScope.forEach((item, i) => pushFromText(`inScope:${i}`, "In-Scope", item));
  proposal.outOfScope.forEach((item, i) => pushFromText(`outOfScope:${i}`, "Out of Scope", item));
  proposal.milestones.forEach((m, i) => pushFromText(`milestone:${i}`, "Timeline", m.when, m.label));
  proposal.investment.forEach((item, i) => pushFromText(`investment:${i}`, "Investment", item));
  proposal.assumptions.forEach((item, i) => pushFromText(`assumption:${i}`, "Assumptions", item));
  clauses.forEach((c) => pushFromText(`clause:${c.id}`, "Protective Clause", c.clause, c.clauseTitle));

  return slots;
}

export function replaceTbcWithResolved(
  text: string,
  prefix: string,
  resolved: Record<string, string>,
): string {
  const parts = text.split(TBC);
  if (parts.length <= 1) return text;
  let out = parts[0] ?? "";
  for (let i = 1; i < parts.length; i++) {
    const val = resolved[`${prefix}:${i - 1}`]?.trim();
    out += (val && val.length > 0 ? val : TBC) + (parts[i] ?? "");
  }
  return out;
}

/** Return a copy of Analysis + active Clauses with all resolved [To be confirmed] values applied. */
export function applyResolvedGaps(
  analysis: Analysis,
  clauses: Trap[],
  resolved: Record<string, string>,
): { analysis: Analysis; clauses: Trap[] } {
  const p = analysis.proposal;
  const resolvedProposal: Proposal = {
    executiveSummary: replaceTbcWithResolved(p.executiveSummary, "summary", resolved),
    inScope: p.inScope.map((item, i) => replaceTbcWithResolved(item, `inScope:${i}`, resolved)),
    outOfScope: p.outOfScope.map((item, i) => replaceTbcWithResolved(item, `outOfScope:${i}`, resolved)),
    milestones: p.milestones.map((m, i) => ({
      label: m.label,
      when: replaceTbcWithResolved(m.when, `milestone:${i}`, resolved),
    })),
    investment: p.investment.map((item, i) => replaceTbcWithResolved(item, `investment:${i}`, resolved)),
    assumptions: p.assumptions.map((item, i) => replaceTbcWithResolved(item, `assumption:${i}`, resolved)),
  };

  const resolvedClauses = clauses.map((c) => ({
    ...c,
    clause: replaceTbcWithResolved(c.clause, `clause:${c.id}`, resolved),
  }));

  return {
    analysis: {
      ...analysis,
      proposal: resolvedProposal,
    },
    clauses: resolvedClauses,
  };
}
