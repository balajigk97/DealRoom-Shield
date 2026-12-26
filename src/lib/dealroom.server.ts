import { GatewayError, streamResponse } from "@lovable.dev/ai-gateway";
import { TBC, aiAnalysisSchema, toAnalysis, type Analysis, type GenerateInput } from "./dealroom/types";

const str = { type: "string" } as const;
function obj(properties: Record<string, unknown>) {
  return { type: "object", properties, required: Object.keys(properties), additionalProperties: false };
}
function arr(items: unknown) {
  return { type: "array", items };
}

const SCHEMA = obj({
  proposal: obj({
    executiveSummary: str,
    inScope: arr(str),
    outOfScope: arr(str),
    milestones: arr(obj({ label: str, when: str })),
    investment: arr(str),
    assumptions: arr(str),
  }),
  audit: obj({
    riskScore: { type: "number" },
    traps: arr(
      obj({
        area: str,
        quote: str,
        danger: str,
        severity: { type: "string", enum: ["low", "medium", "high"] },
        clauseTitle: str,
        clause: str,
      }),
    ),
    missingAssumptions: arr(obj({ title: str, impact: str })),
    objections: arr(obj({ objection: str, rebuttal: str })),
  }),
});

const INSTRUCTIONS = `You are DealRoom Shield. A freelance consultant or small agency pastes a raw client brief. You produce two things.

1. A scoped proposal: executive summary (3-4 sentences), in-scope deliverables, explicit out-of-scope exclusions, timeline and milestones, investment summary, assumptions.
STRICT RULE: never invent prices, dates, quantities or deliverables that the brief or the optional fields do not state or clearly imply. Wherever information is missing, write exactly "${TBC}". Exclusions and assumptions may protect the consultant but must not add work.

2. A hostile buyer audit, written as a sceptical buyer hunting for ways the consultant gets hurt:
- riskScore: overall deal risk for the consultant, 0-100.
- traps: exactly 3 scope-creep traps. "quote" is the exact wording copied from the brief (or "Not addressed in the brief" for a gap), "area" is a 2-4 word label, "danger" is one sentence on why it is dangerous, "severity" is low, medium or high. For each trap also give "clauseTitle" (2-4 words) and "clause": one crisp change-order clause, 1-2 sentences, ready to paste into the proposal.
- missingAssumptions: exactly 2 missing assumptions that could delay the project, each with a one-sentence impact.
- objections: exactly 2 likely CFO or buyer pricing objections, each with a one-sentence rebuttal.

Plain business English. No markdown.`;

/** Returns null whenever the AI service cannot produce a valid analysis; the caller falls back to the built-in engine. */
export async function generateWithAi(input: GenerateInput): Promise<Analysis | null> {
  if (!process.env["LOVABLE_API_KEY"]) return null;
  const user = [
    `Consultant / agency name: ${input.consultant || "not provided"}`,
    `Target budget: ${input.budget || "not provided"}`,
    `Timeline: ${input.timeline || "not provided"}`,
    "",
    "Client brief:",
    input.brief,
  ].join("\n");

  try {
    const stream = await streamResponse({
      model: "openai/gpt-6-astra",
      instructions: INSTRUCTIONS,
      input: [{ role: "user", content: user }],
      reasoning: { effort: "low" },
      text: { format: { type: "json_schema", name: "dealroom_analysis", schema: SCHEMA, strict: true } },
    });
    let text = "";
    let completed = false;
    for await (const event of stream) {
      if (event.type === "response.output_text.delta") text += event.delta;
      else if (event.type === "response.completed") completed = true;
    }
    if (!completed) return null;
    const parsed = aiAnalysisSchema.safeParse(JSON.parse(text));
    return parsed.success ? toAnalysis(parsed.data, "ai") : null;
  } catch (err) {
    if (err instanceof GatewayError) {
      console.error("AI analysis failed", err.code, err.httpStatus, err.ids);
    } else {
      console.error("AI analysis failed", err);
    }
    return null;
  }
}
