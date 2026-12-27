import type { RiskDimension, Severity, Trap } from "./types";

/** Points a protective clause removes from the Deal Risk Score, by trap severity. */
export const CLAUSE_RELIEF: Record<Severity, number> = { high: 12, medium: 8, low: 5 };

/** Points each resolved [To be confirmed] gap removes from Deal Risk Score (capped). */
export const GAP_RELIEF = 3;
const MAX_GAP_RELIEF = 15;
const FLOOR = 5;

/** Deal Risk Score after protective clauses and resolved [To be confirmed] gaps. */
export function effectiveRiskScore(
  baseScore: number,
  traps: Trap[],
  activeIds: string[],
  resolvedGapCount = 0,
): number {
  const clauseRelief = traps
    .filter((t) => activeIds.includes(t.id))
    .reduce((sum, t) => sum + CLAUSE_RELIEF[t.severity], 0);
  const gapRelief = Math.min(MAX_GAP_RELIEF, Math.max(0, resolvedGapCount) * GAP_RELIEF);
  return Math.max(Math.min(baseScore, FLOOR), baseScore - clauseRelief - gapRelief);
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

export interface RiskAxis {
  dimension: RiskDimension;
  label: string;
  score: number;
  level: Severity;
  protectedCount: number;
  totalCount: number;
}

const AXIS_LABELS: Record<RiskDimension, string> = {
  scope: "Scope Clarity",
  revisions: "Revision Control",
  timeline: "Timeline & Deps",
  commercial: "Commercial Safety",
};

const DIMENSIONS: RiskDimension[] = ["scope", "revisions", "timeline", "commercial"];
const SEVERITY_WEIGHT: Record<Severity, number> = { high: 34, medium: 22, low: 14 };

/** Deterministic 4-axis breakdown shared across AI and local runs. */
export function computeRiskBreakdown(
  baseScore: number,
  traps: Trap[],
  activeIds: string[],
  resolvedGapCount = 0,
): RiskAxis[] {
  const baseline = Math.round(Math.max(18, Math.min(55, baseScore * 0.45)));
  const gapDrop = Math.min(18, Math.max(0, resolvedGapCount) * 4);

  return DIMENSIONS.map((dimension) => {
    const related = traps.filter((t) => t.dimension === dimension);
    const active = related.filter((t) => activeIds.includes(t.id));
    const exposedWeight = related
      .filter((t) => !activeIds.includes(t.id))
      .reduce((sum, t) => sum + SEVERITY_WEIGHT[t.severity], 0);
    const shieldedRelief = active.reduce((sum, t) => sum + Math.round(CLAUSE_RELIEF[t.severity] * 1.4), 0);
    const commercialBonus = dimension === "commercial" || dimension === "timeline" ? gapDrop : Math.round(gapDrop / 2);
    const raw = baseline + exposedWeight - shieldedRelief - commercialBonus;
    const score = Math.max(8, Math.min(96, raw));
    return {
      dimension,
      label: AXIS_LABELS[dimension],
      score,
      level: riskLevel(score),
      protectedCount: active.length,
      totalCount: related.length,
    };
  });
}

/** Parse a numeric USD budget from text such as "$25,000", "25k", or "$1.2m". */
export function parseBudgetAmount(text: string): number | null {
  const clean = text.trim();
  if (!clean) return null;

  const currency = /[$€£]\s?(\d[\d,]*(?:\.\d+)?)\s*([kKmM])?/.exec(clean);
  if (currency && currency[1]) {
    const base = Number.parseFloat(currency[1].replace(/,/g, ""));
    if (!Number.isFinite(base) || base <= 0) return null;
    const suffix = currency[2]?.toLowerCase();
    const mult = suffix === "m" ? 1_000_000 : suffix === "k" ? 1_000 : 1;
    const amount = Math.round(base * mult);
    return amount >= 500 ? amount : null;
  }

  const plainK = /\b(\d{1,4}(?:\.\d+)?)\s*([kKmM])\b/.exec(clean);
  if (plainK && plainK[1]) {
    const base = Number.parseFloat(plainK[1]);
    if (!Number.isFinite(base) || base <= 0) return null;
    const mult = plainK[2]?.toLowerCase() === "m" ? 1_000_000 : 1_000;
    return Math.round(base * mult);
  }

  const plainNumber = /^\s*(\d[\d,]{2,})\s*$/.exec(clean);
  if (plainNumber && plainNumber[1]) {
    const amount = Number.parseInt(plainNumber[1].replace(/,/g, ""), 10);
    return Number.isFinite(amount) && amount >= 500 ? amount : null;
  }

  return null;
}

export interface ExposureSummary {
  budget: number;
  totalLow: number;
  totalHigh: number;
  remainingLow: number;
  remainingHigh: number;
  protectedLow: number;
  protectedHigh: number;
}

const MAX_EXPOSURE_RATIO = 0.65;

function roundMoney(value: number): number {
  if (value >= 10_000) return Math.round(value / 250) * 250;
  if (value >= 1_000) return Math.round(value / 50) * 50;
  return Math.round(value / 25) * 25;
}

/** Benchmark unbilled overrun exposure based on detected budget and active shields. */
export function computeExposure(
  budget: number | null,
  traps: Trap[],
  activeIds: string[],
): ExposureSummary | null {
  if (!budget || budget <= 0) return null;

  const rawTotalLowPct = traps.reduce((sum, t) => sum + t.exposurePct.low, 0);
  const rawTotalHighPct = traps.reduce((sum, t) => sum + t.exposurePct.high, 0);
  const capPct = MAX_EXPOSURE_RATIO * 100;
  const scale = rawTotalHighPct > capPct ? capPct / rawTotalHighPct : 1;

  const totalLow = roundMoney((budget * rawTotalLowPct * scale) / 100);
  const totalHigh = Math.max(totalLow + 250, roundMoney((budget * rawTotalHighPct * scale) / 100));

  const remainingTraps = traps.filter((t) => !activeIds.includes(t.id));
  const remLowPct = remainingTraps.reduce((sum, t) => sum + t.exposurePct.low, 0);
  const remHighPct = remainingTraps.reduce((sum, t) => sum + t.exposurePct.high, 0);

  const remainingLow = remainingTraps.length === 0 ? 0 : roundMoney((budget * remLowPct * scale) / 100);
  const remainingHigh =
    remainingTraps.length === 0
      ? 0
      : Math.max(remainingLow + 250, roundMoney((budget * remHighPct * scale) / 100));

  return {
    budget,
    totalLow,
    totalHigh,
    remainingLow,
    remainingHigh,
    protectedLow: Math.max(0, totalLow - remainingLow),
    protectedHigh: Math.max(0, totalHigh - remainingHigh),
  };
}

export function formatCurrency(amount: number): string {
  return `$${Math.round(amount).toLocaleString("en-US")}`;
}

export function formatTrapExposure(budget: number | null, trap: Trap): string {
  if (budget && budget > 0) {
    const low = roundMoney((budget * trap.exposurePct.low) / 100);
    const high = Math.max(low + 250, roundMoney((budget * trap.exposurePct.high) / 100));
    return `+${formatCurrency(low)}–${formatCurrency(high)} est. overrun`;
  }
  return `+${trap.exposurePct.low}–${trap.exposurePct.high}% est. scope creep`;
}
