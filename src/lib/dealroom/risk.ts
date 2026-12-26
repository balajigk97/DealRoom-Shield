import type { Severity, Trap } from "./types";

/** Points a protective clause removes from the Deal Risk Score, by trap severity. */
export const CLAUSE_RELIEF: Record<Severity, number> = { high: 12, medium: 8, low: 5 };

const FLOOR = 5;

/** Deal Risk Score after the protective clauses that are switched on. */
export function effectiveRiskScore(baseScore: number, traps: Trap[], activeIds: string[]): number {
  const relief = traps
    .filter((t) => activeIds.includes(t.id))
    .reduce((sum, t) => sum + CLAUSE_RELIEF[t.severity], 0);
  return Math.max(Math.min(baseScore, FLOOR), baseScore - relief);
}

export function riskLevel(score: number): Severity {
  if (score >= 65) return "high";
  if (score >= 35) return "medium";
  return "low";
}

export const LEVEL_LABEL: Record<Severity, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};
