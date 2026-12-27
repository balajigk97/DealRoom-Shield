import { GatewayError, streamResponse } from "@lovable.dev/ai-gateway";
import { detectBudget } from "./dealroom/engine";
import { parseBudgetAmount } from "./dealroom/risk";
import {
  TBC,
  counselSchema,
  getPersonaMeta,
  proposalSchema,
  redTeamSchema,
  toAnalysis,
  type AgentStageTrace,
  type Analysis,
  type BuyerPersona,
  type GenerateInput,
} from "./dealroom/types";

const str = { type: "string" } as const;
const num = { type: "number" } as const;
function obj(properties: Record<string, unknown>) {
  return { type: "object", properties, required: Object.keys(properties), additionalProperties: false };
}
function arr(items: unknown) {
  return { type: "array", items };
}

const PROPOSAL_JSON_SCHEMA = obj({
  executiveSummary: str,
  inScope: arr(str),
  outOfScope: arr(str),
  milestones: arr(obj({ label: str, when: str })),
  investment: arr(str),
  assumptions: arr(str),
});

const RED_TEAM_JSON_SCHEMA = obj({
  riskScore: num,
  traps: arr(
    obj({
      area: str,
      quote: str,
      danger: str,
      severity: { type: "string", enum: ["low", "medium", "high"] },
      dimension: { type: "string", enum: ["scope", "revisions", "timeline", "commercial"] },
      exposureLowPct: num,
      exposureHighPct: num,
    }),
  ),
  missingAssumptions: arr(obj({ title: str, impact: str })),
  objections: arr(obj({ objection: str })),
});

const COUNSEL_JSON_SCHEMA = obj({
  clauses: arr(obj({ clauseTitle: str, clause: str })),
  rebuttals: arr(str),
});

async function runJsonAgent(
  name: string,
  instructions: string,
  prompt: string,
  schema: Record<string, unknown>,
): Promise<unknown> {
  const stream = await streamResponse({
    model: "openai/gpt-6-astra",
    instructions,
    input: [{ role: "user", content: prompt }],
    reasoning: { effort: "low" },
    text: { format: { type: "json_schema", name, schema, strict: true } },
  });
  let text = "";
  let completed = false;
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") text += event.delta;
    else if (event.type === "response.completed") completed = true;
  }
  if (!completed) return null;
  return JSON.parse(text) as unknown;
}

/**
 * True 3-agent adversarial pipeline:
 * 1) Scope Architect drafts a strictly grounded proposal.
 * 2) Hostile Buyer Red-Teamer reads both the brief AND Agent 1's proposal to attack loopholes.
 * 3) Contract Shield Counsel writes tailored protective clauses & rebuttals for Agent 2's exact traps.
 * Returns null whenever the AI service cannot complete all stages so the caller falls back cleanly.
 */
export async function generateWithAi(input: GenerateInput): Promise<Analysis | null> {
  if (!process.env["LOVABLE_API_KEY"]) return null;

  const persona: BuyerPersona = input.persona ?? "stakeholder";
  const personaMeta = getPersonaMeta(persona);
  const briefContext = [
    `Consultant / agency name: ${input.consultant || "not provided"}`,
    `Target budget: ${input.budget || "not provided"}`,
    `Timeline: ${input.timeline || "not provided"}`,
    "",
    "Client brief:",
    input.brief,
  ].join("\n");

  try {
    // Stage 1: Scope Architect
    const t1 = Date.now();
    const proposalRaw = await runJsonAgent(
      "dealroom_scope_architect",
      `You are Agent 1 (Scope Architect) of DealRoom Shield. Turn a raw client brief into a crisp, tightly scoped proposal: executiveSummary (3-4 sentences), inScope deliverables, explicit outOfScope exclusions, milestones, investment summary, and assumptions. STRICT RULE: never invent prices, dates, quantities or deliverables not stated or clearly implied by the brief or optional fields. Wherever information is missing, write exactly "${TBC}". Plain business English. No markdown.`,
      briefContext,
      PROPOSAL_JSON_SCHEMA,
    );
    const proposalParsed = proposalSchema.safeParse(proposalRaw);
    if (!proposalParsed.success) return null;
    const proposal = proposalParsed.data;
    const architectMs = Date.now() - t1;

    // Stage 2: Hostile Buyer Red-Teamer (attacks the brief AND Agent 1's drafted proposal)
    const t2 = Date.now();
    const redTeamPrompt = [
      briefContext,
      "",
      "Drafted Proposal from Scope Architect:",
      JSON.stringify(proposal),
    ].join("\n");
    const redTeamRaw = await runJsonAgent(
      "dealroom_red_teamer",
      `You are Agent 2 (Hostile Buyer Red-Teamer) acting as a "${personaMeta.label}" (${personaMeta.tagline}). Focus heavily on: ${personaMeta.focus}. Read BOTH the raw brief and the Scope Architect's draft proposal, and find ways to squeeze free work or delay sign-off:
- riskScore: overall deal risk for the consultant, 0-100.
- traps: exactly 3 scope-creep or commercial traps. "quote" MUST be exact wording copied verbatim from the client brief (or "Not addressed in the brief" for an omission). "area" is 2-4 words. "danger" is one sharp sentence on how you will exploit it. "severity" is low, medium or high. "dimension" is one of scope, revisions, timeline, commercial. "exposureLowPct" and "exposureHighPct" are realistic % overrun estimates (e.g. 10 and 20).
- missingAssumptions: exactly 2 missing assumptions that could stall delivery, each with a 1-sentence impact.
- objections: exactly 2 sharp pricing or contract objections this ${personaMeta.shortLabel} persona would raise.
Plain business English. No markdown.`,
      redTeamPrompt,
      RED_TEAM_JSON_SCHEMA,
    );
    const redTeamParsed = redTeamSchema.safeParse(redTeamRaw);
    if (!redTeamParsed.success) return null;
    const redTeam = redTeamParsed.data;
    const redTeamMs = Date.now() - t2;

    // Stage 3: Contract Shield Counsel (drafts clauses & rebuttals tailored to Agent 2's attacks)
    const t3 = Date.now();
    const counselPrompt = [
      `Buyer Persona: ${personaMeta.label}`,
      "Flagged Traps:",
      JSON.stringify(redTeam.traps.slice(0, 3)),
      "Likely Objections:",
      JSON.stringify(redTeam.objections.slice(0, 2)),
    ].join("\n\n");
    const counselRaw = await runJsonAgent(
      "dealroom_shield_counsel",
      `You are Agent 3 (Contract Shield Counsel) of DealRoom Shield. Given the 3 traps and 2 buyer objections from the Red-Teamer:
- clauses: exactly 3 items in the exact same order as the 3 traps. Each has "clauseTitle" (2-4 words) and "clause" (1-2 crisp, diplomatic, paste-ready sentences protecting the consultant; use "${TBC}" for any unstated numbers like revision counts or turnaround days).
- rebuttals: exactly 2 items in the exact same order as the 2 objections, each a calm, firm 1-sentence rebuttal.
Plain business English. No markdown.`,
      counselPrompt,
      COUNSEL_JSON_SCHEMA,
    );
    const counselParsed = counselSchema.safeParse(counselRaw);
    if (!counselParsed.success) return null;
    const counsel = counselParsed.data;
    const counselMs = Date.now() - t3;

    const mergedTraps = redTeam.traps.slice(0, 3).map((trap, i) => ({
      area: trap.area,
      quote: trap.quote,
      danger: trap.danger,
      severity: trap.severity,
      dimension: trap.dimension,
      exposurePct: { low: trap.exposureLowPct, high: trap.exposureHighPct },
      clauseTitle: counsel.clauses[i]?.clauseTitle ?? "Protective Clause",
      clause: counsel.clauses[i]?.clause ?? "Out-of-scope requests require a written change order.",
    }));

    const mergedObjections = redTeam.objections.slice(0, 2).map((objItem, i) => ({
      objection: objItem.objection,
      rebuttal:
        counsel.rebuttals[i] ??
        "Pricing reflects the listed scope; we can adjust scope cleanly rather than discounting delivery.",
    }));

    const budgetText = input.budget.trim() || detectBudget(input.brief);
    const detectedBudget = parseBudgetAmount(budgetText);

    const trace: AgentStageTrace[] = [
      {
        id: "architect",
        name: "Scope Architect",
        role: "Drafts strictly grounded deliverables & exclusions",
        engine: "ai",
        durationMs: architectMs,
        summary: `Scoped ${proposal.inScope.length} deliverables and ${proposal.outOfScope.length} exclusions from the brief.`,
      },
      {
        id: "red_teamer",
        name: `${personaMeta.shortLabel} Red-Teamer`,
        role: `Attacks draft as ${personaMeta.label}`,
        engine: "ai",
        durationMs: redTeamMs,
        summary: `Audited Agent 1's draft, flagged 3 traps, and scored risk at ${Math.round(redTeam.riskScore)}/100.`,
      },
      {
        id: "counsel",
        name: "Contract Shield Counsel",
        role: "Generates targeted change-order clauses & rebuttals",
        engine: "ai",
        durationMs: counselMs,
        summary: `Drafted 3 tailored protective clauses and 2 ${personaMeta.shortLabel.toLowerCase()} rebuttals.`,
      },
    ];

    return toAnalysis(
      {
        proposal,
        audit: {
          riskScore: redTeam.riskScore,
          traps: mergedTraps,
          missingAssumptions: redTeam.missingAssumptions.slice(0, 2),
          objections: mergedObjections,
        },
      },
      "ai",
      { persona, detectedBudget, trace },
    );
  } catch (err) {
    if (err instanceof GatewayError) {
      console.error("AI analysis failed", err.code, err.httpStatus, err.ids);
    } else {
      console.error("AI analysis failed", err);
    }
    return null;
  }
}
