import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SparTurn } from "./dealroom/sparring-local";
import { runBuyerSparring } from "./sparring.server";

const sparInputSchema = z.object({
  brief: z.string().min(1).max(20000),
  persona: z.enum(["stakeholder", "cfo", "legal"]),
  proposalSummary: z.string().min(1).max(4000),
  activeClauses: z.array(z.object({ id: z.string(), area: z.string(), clauseTitle: z.string() })).max(6),
  exposedTraps: z
    .array(z.object({ id: z.string(), area: z.string(), quote: z.string(), clauseTitle: z.string() }))
    .max(6),
  history: z.array(z.object({ role: z.enum(["buyer", "consultant"]), text: z.string().max(2000) })).max(10),
  userMessage: z.string().max(2000),
});

type SparResult = { ok: true; turn: SparTurn } | { ok: false };

export const sparWithBuyer = createServerFn({ method: "POST" })
  .inputValidator((data) => sparInputSchema.parse(data))
  .handler(async ({ data }): Promise<SparResult> => {
    const turn = await runBuyerSparring(data);
    return turn ? { ok: true, turn } : { ok: false };
  });
