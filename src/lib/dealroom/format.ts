import type { Analysis, Trap } from "./types";

function list(items: string[]): string {
  return items.map((i) => `- ${i}`).join("\n");
}

/** Plain-text proposal for the clipboard, including the protective clauses switched on. */
export function proposalToText(analysis: Analysis, clauses: Trap[], consultant: string): string {
  const p = analysis.proposal;
  const parts = [
    `PROPOSAL${consultant ? ` — ${consultant}` : ""}`,
    `EXECUTIVE SUMMARY\n${p.executiveSummary}`,
    `IN-SCOPE DELIVERABLES\n${list(p.inScope)}`,
    `OUT OF SCOPE\n${list(p.outOfScope)}`,
    `TIMELINE & MILESTONES\n${list(p.milestones.map((m) => `${m.label}: ${m.when}`))}`,
    `INVESTMENT SUMMARY\n${list(p.investment)}`,
    `ASSUMPTIONS\n${list(p.assumptions)}`,
  ];
  if (clauses.length > 0) {
    parts.push(`PROTECTIVE CLAUSES\n${list(clauses.map((c) => `${c.clauseTitle}: ${c.clause}`))}`);
  }
  return parts.join("\n\n");
}
