import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { buildLocalAnalysis } from "@/lib/dealroom/engine";
import { buildCoverEmail, proposalToMarkdown } from "@/lib/dealroom/format";
import { applyResolvedGaps, extractGapSlots } from "@/lib/dealroom/gaps";
import {
  computeExposure,
  computeRiskBreakdown,
  effectiveRiskScore,
  parseBudgetAmount,
} from "@/lib/dealroom/risk";
import { SAMPLE_INPUT } from "@/lib/dealroom/sample";
import { buildLocalSparTurn, buildSparInput } from "@/lib/dealroom/sparring-local";
import { TBC } from "@/lib/dealroom/types";

describe("multi-agent pipeline and buyer personas", () => {
  it("records a 3-agent orchestration trace for local runs", () => {
    const analysis = buildLocalAnalysis({ ...SAMPLE_INPUT, persona: "cfo" });
    expect(analysis.persona).toBe("cfo");
    expect(analysis.trace.map((t) => t.id)).toEqual(["architect", "red_teamer", "counsel"]);
    expect(analysis.trace.every((t) => t.durationMs > 0 && t.summary.length > 0)).toBe(true);
  });

  it("tailors objections by buyer persona", () => {
    const cfo = buildLocalAnalysis({ ...SAMPLE_INPUT, persona: "cfo" });
    const legal = buildLocalAnalysis({ ...SAMPLE_INPUT, persona: "legal" });
    expect(cfo.audit.objections[0]?.objection).not.toBe(legal.audit.objections[0]?.objection);
    expect(legal.audit.objections.map((o) => o.objection).join(" ")).toMatch(/third-party|counsel|acceptance/i);
  });
});

describe("Margin-at-Risk and 4-axis breakdown", () => {
  it("parses budget strings into numeric USD values", () => {
    expect(parseBudgetAmount("$25,000")).toBe(25000);
    expect(parseBudgetAmount("40k")).toBe(40000);
    expect(parseBudgetAmount("$1.5M")).toBe(1500000);
    expect(parseBudgetAmount("TBD")).toBeNull();
  });

  it("shifts exposure from unshielded to protected as clauses are toggled ON", () => {
    const analysis = buildLocalAnalysis(SAMPLE_INPUT);
    expect(analysis.detectedBudget).toBe(25000);

    const none = computeExposure(analysis.detectedBudget, analysis.audit.traps, []);
    const allIds = analysis.audit.traps.map((t) => t.id);
    const all = computeExposure(analysis.detectedBudget, analysis.audit.traps, allIds);

    expect(none).not.toBeNull();
    expect(all).not.toBeNull();
    expect(none!.remainingHigh).toBeGreaterThan(0);
    expect(none!.protectedHigh).toBe(0);
    expect(all!.remainingHigh).toBe(0);
    expect(all!.protectedHigh).toBe(all!.totalHigh);
  });

  it("produces 4 risk axes that improve with clauses and resolved gaps", () => {
    const analysis = buildLocalAnalysis(SAMPLE_INPUT);
    const before = computeRiskBreakdown(analysis.audit.riskScore, analysis.audit.traps, [], 0);
    const after = computeRiskBreakdown(
      analysis.audit.riskScore,
      analysis.audit.traps,
      analysis.audit.traps.map((t) => t.id),
      3,
    );
    expect(before).toHaveLength(4);
    const beforeSum = before.reduce((s, a) => s + a.score, 0);
    const afterSum = after.reduce((s, a) => s + a.score, 0);
    expect(afterSum).toBeLessThan(beforeSum);
  });
});

describe("inline [To be confirmed] gap resolver", () => {
  it("extracts placeholders, applies values cleanly, and lowers risk score", () => {
    const analysis = buildLocalAnalysis(SAMPLE_INPUT);
    const clauses = analysis.audit.traps.slice(0, 1);
    const slots = extractGapSlots(analysis.proposal, clauses, {});
    expect(slots.length).toBeGreaterThan(0);

    const resolved: Record<string, string> = {};
    slots.forEach((slot, i) => {
      resolved[slot.key] = `Confirmed-${i + 1}`;
    });

    const applied = applyResolvedGaps(analysis, clauses, resolved);
    expect(JSON.stringify(applied.analysis.proposal)).not.toContain(TBC);
    expect(JSON.stringify(applied.clauses)).not.toContain(TBC);

    const scoreBefore = effectiveRiskScore(analysis.audit.riskScore, analysis.audit.traps, [], 0);
    const scoreAfter = effectiveRiskScore(analysis.audit.riskScore, analysis.audit.traps, [], slots.length);
    expect(scoreAfter).toBeLessThan(scoreBefore);
  });
});

describe("exports and cover email", () => {
  it("builds Markdown proposal and diplomatic cover email with questions", () => {
    const analysis = buildLocalAnalysis(SAMPLE_INPUT);
    const clauses = analysis.audit.traps.slice(0, 2);
    const md = proposalToMarkdown(analysis, clauses, "Northbeam Studio", 52);
    expect(md).toContain("# Proposal — Northbeam Studio");
    expect(md).toContain("## Protective Clauses");

    const email = buildCoverEmail(analysis, clauses, "Northbeam Studio", "firm", ["Payment schedule"]);
    expect(email.subject).toContain("Northbeam Studio");
    expect(email.body).toContain(clauses[0]!.clauseTitle);
    expect(email.questions.length).toBeGreaterThan(0);
  });
});

describe("adversarial buyer sparring", () => {
  it("exploits an unshielded trap first, then pivots once all clauses are armed", () => {
    const analysis = buildLocalAnalysis(SAMPLE_INPUT);
    const unshieldedInput = buildSparInput(SAMPLE_INPUT.brief, analysis, [], [], "");
    const unshieldedTurn = buildLocalSparTurn(unshieldedInput, analysis);
    expect(unshieldedTurn.exploitedTrapId).toBe(analysis.audit.traps[0]?.id);
    expect(unshieldedTurn.exploitedGap).not.toBeNull();

    const allIds = analysis.audit.traps.map((t) => t.id);
    const shieldedInput = buildSparInput(SAMPLE_INPUT.brief, analysis, allIds, [], "");
    const shieldedTurn = buildLocalSparTurn(shieldedInput, analysis);
    expect(shieldedTurn.exploitedTrapId).toBeNull();
    expect(shieldedTurn.exploitedGap).toBeNull();
  });
});

describe("PWA manifest, service worker, and icons", () => {
  it("includes a valid web app manifest, service worker, and Apple/Android icons", () => {
    const publicDir = path.resolve(process.cwd(), "public");
    const manifestPath = path.join(publicDir, "manifest.webmanifest");
    const swPath = path.join(publicDir, "sw.js");
    expect(fs.existsSync(manifestPath)).toBe(true);
    expect(fs.existsSync(swPath)).toBe(true);

    const manifestSchema = z.object({
      display: z.string(),
      start_url: z.string(),
      icons: z.array(z.object({ src: z.string() })),
    });
    const manifest = manifestSchema.parse(JSON.parse(fs.readFileSync(manifestPath, "utf8")));
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/");
    expect(manifest.icons.length).toBeGreaterThanOrEqual(3);

    for (const icon of manifest.icons) {
      expect(fs.existsSync(path.join(publicDir, icon.src.replace(/^\//, "")))).toBe(true);
    }
    expect(fs.existsSync(path.join(publicDir, "icons/apple-touch-icon.png"))).toBe(true);
  });
});
