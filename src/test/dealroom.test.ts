import { describe, expect, it } from "vitest";
import { buildLocalAnalysis } from "@/lib/dealroom/engine";
import { effectiveRiskScore, riskLevel } from "@/lib/dealroom/risk";
import { SAMPLE_INPUT } from "@/lib/dealroom/sample";
import { TBC } from "@/lib/dealroom/types";

describe("hostile buyer audit", () => {
  const analysis = buildLocalAnalysis(SAMPLE_INPUT);

  it("returns 3 traps, 2 missing assumptions and 2 objections with a 0-100 score", () => {
    expect(analysis.audit.traps).toHaveLength(3);
    expect(analysis.audit.missingAssumptions).toHaveLength(2);
    expect(analysis.audit.objections).toHaveLength(2);
    expect(analysis.audit.riskScore).toBeGreaterThanOrEqual(0);
    expect(analysis.audit.riskScore).toBeLessThanOrEqual(100);
  });

  it("quotes traps from the brief itself", () => {
    for (const trap of analysis.audit.traps) {
      expect(SAMPLE_INPUT.brief).toContain(trap.quote.replace(/…$/, ""));
    }
  });

  it("lowers the Deal Risk Score for every protective clause switched on", () => {
    const { traps, riskScore } = analysis.audit;
    const ids = traps.map((t) => t.id);
    const one = effectiveRiskScore(riskScore, traps, ids.slice(0, 1));
    const all = effectiveRiskScore(riskScore, traps, ids);
    expect(effectiveRiskScore(riskScore, traps, [])).toBe(riskScore);
    expect(one).toBeLessThan(riskScore);
    expect(all).toBeLessThan(one);
  });

  it("labels scores Low, Medium and High", () => {
    expect(riskLevel(20)).toBe("low");
    expect(riskLevel(50)).toBe("medium");
    expect(riskLevel(80)).toBe("high");
  });
});

describe("scoped proposal", () => {
  it("uses the $25,000 stated in the sample brief", () => {
    const { proposal } = buildLocalAnalysis(SAMPLE_INPUT);
    expect(proposal.investment.join(" ")).toContain("$25,000");
  });

  it("never invents a price or date: missing info is marked [To be confirmed]", () => {
    const { proposal } = buildLocalAnalysis({
      brief: "We need a new onboarding flow for our mobile product. Please send a proposal.",
      consultant: "",
      budget: "",
      timeline: "",
    });
    expect(proposal.investment[0]).toBe(`Total investment: ${TBC}`);
    expect(proposal.milestones.every((m) => m.when === TBC)).toBe(true);
    expect(JSON.stringify(proposal)).not.toMatch(/\$\d/);
  });
});
