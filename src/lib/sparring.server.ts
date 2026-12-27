import { GatewayError, streamResponse } from "@lovable.dev/ai-gateway";
import { z } from "zod";
import type { SparInput, SparTurn } from "./dealroom/sparring-local";
import { getPersonaMeta } from "./dealroom/types";

const sparResponseSchema = z.object({
  reply: z.string().min(1),
  exploitedTrapId: z.string().nullable(),
  exploitedGap: z.string().nullable(),
  coachingHint: z.string().min(1),
  suggestedCounter: z.string().min(1),
});

const SPAR_JSON_SCHEMA = {
  type: "object",
  properties: {
    reply: { type: "string" },
    exploitedTrapId: { type: ["string", "null"] },
    exploitedGap: { type: ["string", "null"] },
    coachingHint: { type: "string" },
    suggestedCounter: { type: "string" },
  },
  required: ["reply", "exploitedTrapId", "exploitedGap", "coachingHint", "suggestedCounter"],
  additionalProperties: false,
};

export async function runBuyerSparring(input: SparInput): Promise<SparTurn | null> {
  if (!process.env["LOVABLE_API_KEY"]) return null;

  const personaMeta = getPersonaMeta(input.persona);
  const turnCount = input.history.filter((m) => m.role === "buyer").length + 1;

  const systemPrompt = `You are simulating a live negotiation turn (Turn ${turnCount} of 3) as a "${personaMeta.label}" (${personaMeta.tagline}).
Rules:
1. Check EXPOSED TRAPS first. If any trap is exposed (protective clause NOT armed), aggressively but realistically exploit that exact loophole in your "reply", and set "exploitedTrapId" to its exact id and "exploitedGap" to a short 3-6 word label.
2. If ALL traps are armed (EXPOSED TRAPS is empty), explicitly acknowledge that the proposal's protective clauses are tight, set "exploitedTrapId" and "exploitedGap" to null, and pressure the consultant on price, payment terms, or speed instead.
3. Keep "reply" realistic, punchy, and 2-3 sentences max.
4. Provide a 1-sentence "coachingHint" for the consultant and a 1-2 sentence "suggestedCounter" they can send back.
5. Plain business English. No markdown.`;

  const userPrompt = [
    `Proposal summary: ${input.proposalSummary}`,
    `ARMED protective clauses: ${input.activeClauses.length > 0 ? input.activeClauses.map((c) => c.clauseTitle).join(", ") : "None"}`,
    `EXPOSED traps (unshielded): ${input.exposedTraps.length > 0 ? JSON.stringify(input.exposedTraps) : "None — all traps shielded"}`,
    `Client brief excerpt: ${input.brief.slice(0, 1400)}`,
    `Conversation so far: ${JSON.stringify(input.history)}`,
    `Consultant's latest message: ${input.userMessage || "(Consultant just sent the proposal — open the negotiation!)"}`,
  ].join("\n\n");

  try {
    const stream = await streamResponse({
      model: "openai/gpt-6-astra",
      instructions: systemPrompt,
      input: [{ role: "user", content: userPrompt }],
      reasoning: { effort: "low" },
      text: { format: { type: "json_schema", name: "dealroom_buyer_spar", schema: SPAR_JSON_SCHEMA, strict: true } },
    });

    let text = "";
    let completed = false;
    for await (const event of stream) {
      if (event.type === "response.output_text.delta") text += event.delta;
      else if (event.type === "response.completed") completed = true;
    }
    if (!completed) return null;

    const parsed = sparResponseSchema.safeParse(JSON.parse(text));
    if (!parsed.success) return null;

    const validTrapIds = new Set(input.exposedTraps.map((t) => t.id));
    const safeTrapId =
      parsed.data.exploitedTrapId && validTrapIds.has(parsed.data.exploitedTrapId)
        ? parsed.data.exploitedTrapId
        : null;

    return {
      source: "ai",
      reply: parsed.data.reply,
      exploitedTrapId: safeTrapId,
      exploitedGap: parsed.data.exploitedGap,
      coachingHint: parsed.data.coachingHint,
      suggestedCounter: parsed.data.suggestedCounter,
    };
  } catch (err) {
    if (err instanceof GatewayError) {
      console.error("Buyer sparring failed", err.code, err.httpStatus, err.ids);
    } else {
      console.error("Buyer sparring failed", err);
    }
    return null;
  }
}
