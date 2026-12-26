import { z } from "zod";

export const TBC = "[To be confirmed]";

export type Severity = "low" | "medium" | "high";

export interface GenerateInput {
  brief: string;
  consultant: string;
  budget: string;
  timeline: string;
}

const severity = z.enum(["low", "medium", "high"]);

/** Shape the AI model must return. Ids and source are added by the app. */
export const aiAnalysisSchema = z.object({
  proposal: z.object({
    executiveSummary: z.string().min(1),
    inScope: z.array(z.string()).min(1),
    outOfScope: z.array(z.string()).min(1),
    milestones: z.array(z.object({ label: z.string(), when: z.string() })).min(1),
    investment: z.array(z.string()).min(1),
    assumptions: z.array(z.string()).min(1),
  }),
  audit: z.object({
    riskScore: z.number(),
    traps: z
      .array(
        z.object({
          area: z.string(),
          quote: z.string(),
          danger: z.string(),
          severity,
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

export interface Trap {
  id: string;
  area: string;
  quote: string;
  danger: string;
  severity: Severity;
  clauseTitle: string;
  clause: string;
}

export interface Analysis {
  source: "ai" | "local";
  proposal: AiAnalysis["proposal"];
  audit: Omit<AiAnalysis["audit"], "traps"> & { traps: Trap[] };
}

export function toAnalysis(raw: AiAnalysis, source: Analysis["source"]): Analysis {
  return {
    source,
    proposal: raw.proposal,
    audit: {
      riskScore: Math.max(0, Math.min(100, Math.round(raw.audit.riskScore))),
      traps: raw.audit.traps.slice(0, 3).map((t, i) => ({ ...t, id: `trap-${i}` })),
      missingAssumptions: raw.audit.missingAssumptions.slice(0, 2),
      objections: raw.audit.objections.slice(0, 2),
    },
  };
}
