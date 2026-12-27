import { z } from "zod";

export const TBC = "[To be confirmed]";

export type Severity = "low" | "medium" | "high";

export type BuyerPersona = "stakeholder" | "cfo" | "legal";

export type RiskDimension = "scope" | "revisions" | "timeline" | "commercial";

export interface PersonaMeta {
  id: BuyerPersona;
  label: string;
  shortLabel: string;
  tagline: string;
  focus: string;
}

export const BUYER_PERSONAS: PersonaMeta[] = [
  {
    id: "stakeholder",
    label: "Scope-Creeping Stakeholder",
    shortLabel: "Stakeholder",
    tagline: "Marketing / product lead sneaking in extra pages, quick tweaks & endless revisions",
    focus: "Vague deliverables, maybe-items, unlimited revisions, and committee sign-off",
  },
  {
    id: "cfo",
    label: "Ruthless CFO / Procurement",
    shortLabel: "CFO / Finance",
    tagline: "Finance lead squeezing fixed fees, delaying deposits, and demanding free extras",
    focus: "Unpriced scope, missing payment terms, fixed-fee leverage, and ROI pushback",
  },
  {
    id: "legal",
    label: "Enterprise Legal / IT",
    shortLabel: "Legal / IT",
    tagline: "Counsel & IT hunting third-party API liability, IP gaps, and open-ended support SLAs",
    focus: "Third-party systems, post-delivery support, client materials, and acceptance criteria",
  },
];

export function getPersonaMeta(persona: BuyerPersona): PersonaMeta {
  return BUYER_PERSONAS.find((p) => p.id === persona) ?? BUYER_PERSONAS[0]!;
}

export interface GenerateInput {
  brief: string;
  consultant: string;
  budget: string;
  timeline: string;
  persona?: BuyerPersona;
}

const severitySchema = z.enum(["low", "medium", "high"]);
const dimensionSchema = z.enum(["scope", "revisions", "timeline", "commercial"]);

export const proposalSchema = z.object({
  executiveSummary: z.string().min(1),
  inScope: z.array(z.string()).min(1),
  outOfScope: z.array(z.string()).min(1),
  milestones: z.array(z.object({ label: z.string(), when: z.string() })).min(1),
  investment: z.array(z.string()).min(1),
  assumptions: z.array(z.string()).min(1),
});

export const redTeamTrapSchema = z.object({
  area: z.string(),
  quote: z.string(),
  danger: z.string(),
  severity: severitySchema,
  dimension: dimensionSchema,
  exposureLowPct: z.number(),
  exposureHighPct: z.number(),
});

export const redTeamSchema = z.object({
  riskScore: z.number(),
  traps: z.array(redTeamTrapSchema).min(3),
  missingAssumptions: z.array(z.object({ title: z.string(), impact: z.string() })).min(2),
  objections: z.array(z.object({ objection: z.string() })).min(2),
});

export const counselSchema = z.object({
  clauses: z.array(z.object({ clauseTitle: z.string(), clause: z.string() })).min(3),
  rebuttals: z.array(z.string()).min(2),
});

/** Shape the full analysis normalizes from. Ids and source are added by the app. */
export const aiAnalysisSchema = z.object({
  proposal: proposalSchema,
  audit: z.object({
    riskScore: z.number(),
    traps: z
      .array(
        z.object({
          area: z.string(),
          quote: z.string(),
          danger: z.string(),
          severity: severitySchema,
          dimension: dimensionSchema,
          exposurePct: z.object({ low: z.number(), high: z.number() }),
          clauseTitle: z.string(),
          clause: z.string(),
        }),
      )
      .min(3),
    missingAssumptions: z.array(z.object({ title: z.string(), impact: z.string() })).min(2),
    objections: z.array(z.object({ objection: z.string(), rebuttal: z.string() })).min(2),
  }),
});

export type AiAnalysis = z.infer<typeof aiAnalysisSchema>;
export type Proposal = AiAnalysis["proposal"];

export interface AgentStageTrace {
  id: "architect" | "red_teamer" | "counsel";
  name: string;
  role: string;
  engine: "ai" | "local";
  durationMs: number;
  summary: string;
}

export interface Trap {
  id: string;
  area: string;
  quote: string;
  danger: string;
  severity: Severity;
  dimension: RiskDimension;
  exposurePct: { low: number; high: number };
  clauseTitle: string;
  clause: string;
}

export interface Analysis {
  source: "ai" | "local";
  persona: BuyerPersona;
  detectedBudget: number | null;
  proposal: Proposal;
  audit: Omit<AiAnalysis["audit"], "traps"> & { traps: Trap[] };
  trace: AgentStageTrace[];
}

function clampPct(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function toAnalysis(
  raw: AiAnalysis,
  source: Analysis["source"],
  options?: {
    persona?: BuyerPersona;
    detectedBudget?: number | null;
    trace?: AgentStageTrace[];
  },
): Analysis {
  const persona = options?.persona ?? "stakeholder";
  const detectedBudget = options?.detectedBudget ?? null;
  const trace = options?.trace ?? [];

  return {
    source,
    persona,
    detectedBudget,
    proposal: raw.proposal,
    audit: {
      riskScore: Math.max(0, Math.min(100, Math.round(raw.audit.riskScore))),
      traps: raw.audit.traps.slice(0, 3).map((t, i) => {
        const low = clampPct(t.exposurePct.low, 3, 35);
        const high = Math.max(low + 2, clampPct(t.exposurePct.high, 5, 45));
        return {
          ...t,
          id: `trap-${i}`,
          exposurePct: { low, high },
        };
      }),
      missingAssumptions: raw.audit.missingAssumptions.slice(0, 2),
      objections: raw.audit.objections.slice(0, 2),
    },
    trace,
  };
}
