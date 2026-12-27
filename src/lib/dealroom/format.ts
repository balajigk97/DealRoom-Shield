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

/** GitHub-Flavored Markdown export for Notion, Linear, or email tools. */
export function proposalToMarkdown(analysis: Analysis, clauses: Trap[], consultant: string, score: number): string {
  const p = analysis.proposal;
  const lines = [
    `# Proposal${consultant ? ` — ${consultant}` : ""}`,
    "",
    `> DealRoom Shield Score: **${score}/100** · ${clauses.length} protective ${clauses.length === 1 ? "clause" : "clauses"} active`,
    "",
    "## Executive Summary",
    p.executiveSummary,
    "",
    "## In-Scope Deliverables",
    list(p.inScope),
    "",
    "## Explicit Out-of-Scope Exclusions",
    list(p.outOfScope),
  ];

  if (clauses.length > 0) {
    lines.push("", "## Protective Clauses", list(clauses.map((c) => `**${c.clauseTitle}.** ${c.clause}`)));
  }

  lines.push(
    "",
    "## Timeline & Milestones",
    "| Milestone | Target |",
    "| --- | --- |",
    ...p.milestones.map((m) => `| ${m.label} | ${m.when} |`),
    "",
    "## Investment Summary",
    list(p.investment),
    "",
    "## Assumptions",
    list(p.assumptions),
  );

  return lines.join("\n");
}

export type EmailTone = "collaborative" | "firm" | "executive";

export interface CoverEmail {
  subject: string;
  body: string;
  questions: string[];
}

export function buildClarificationQuestions(analysis: Analysis, unresolvedGapLabels: string[]): string[] {
  const fromAssumptions = analysis.audit.missingAssumptions.map((m) => {
    const clean = m.title.replace(/^No\s+/i, "");
    return `Could you confirm the ${clean.toLowerCase()} so we can lock the schedule cleanly?`;
  });

  const uniqueGapLabels = Array.from(new Set(unresolvedGapLabels)).slice(0, 3);
  const fromGaps = uniqueGapLabels.map(
    (label) => `Before we finalize the SOW, what would you like us to set for "${label}"?`,
  );

  return [...fromAssumptions, ...fromGaps].slice(0, 5);
}

/** Builds a diplomatic, send-ready cover email framing scope boundaries cleanly. */
export function buildCoverEmail(
  analysis: Analysis,
  clauses: Trap[],
  consultant: string,
  tone: EmailTone,
  unresolvedGapLabels: string[],
): CoverEmail {
  const sender = consultant.trim() || "Your Name";
  const questions = buildClarificationQuestions(analysis, unresolvedGapLabels);
  const topDeliverables = analysis.proposal.inScope.slice(0, 3);
  const clauseNames = clauses.map((c) => c.clauseTitle);

  const subjectByTone: Record<EmailTone, string> = {
    collaborative: `Scoped Proposal & Quick Alignment Notes${consultant ? ` — ${consultant}` : ""}`,
    firm: `Fixed-Scope Proposal & Commercial Terms${consultant ? ` — ${consultant}` : ""}`,
    executive: `Proposal Summary & Sign-Off Path${consultant ? ` — ${consultant}` : ""}`,
  };

  const openerByTone: Record<EmailTone, string> = {
    collaborative:
      "Thanks for sharing the brief — excited about the project. I've attached a tightly scoped proposal so we're 100% aligned on deliverables, milestones, and expectations from day one.",
    firm:
      "Thank you for the brief. Attached is our fixed-scope proposal detailing exact deliverables, explicit exclusions, and our change-order process so we can hit your target timeline without surprises.",
    executive:
      "Attached is the scoped proposal based on your brief, structured for fast review and predictable delivery.",
  };

  const protectionLine =
    clauseNames.length > 0
      ? tone === "collaborative"
        ? `To keep the schedule moving smoothly for both teams, I included clear guardrails around ${clauseNames.join(", ")}.`
        : `To protect delivery quality and timeline certainty, the agreement explicitly covers ${clauseNames.join(", ")}.`
      : "I've separated core deliverables from optional/Phase 2 items so we can prioritize what moves the needle first.";

  const questionBlock =
    questions.length > 0
      ? `\n\nBefore we kick off, could you confirm ${questions.length === 1 ? "this quick detail" : "these quick details"}?\n${questions.map((q, i) => `${i + 1}. ${q}`).join("\n")}`
      : "\n\nAll core terms are filled in — reply with approval and I will send kickoff details right away.";

  const closingByTone: Record<EmailTone, string> = {
    collaborative: "Happy to hop on a quick 15-minute call if you'd like to adjust any priorities or Phase 2 items.",
    firm: "Once you confirm the open items above, we'll lock the final dates and reserve the delivery window.",
    executive: "Let me know if you're ready to proceed or want to adjust scope before sign-off.",
  };

  const body = [
    "Hi there,",
    "",
    openerByTone[tone],
    "",
    "What's included in this phase:",
    list(topDeliverables),
    "",
    protectionLine + questionBlock,
    "",
    closingByTone[tone],
    "",
    "Best,",
    sender,
  ].join("\n");

  return {
    subject: subjectByTone[tone],
    body,
    questions,
  };
}
