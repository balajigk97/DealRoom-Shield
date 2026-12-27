import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { generateWithAi } from "./dealroom.server";
import type { Analysis } from "./dealroom/types";

const inputSchema = z.object({
  brief: z.string().trim().min(1).max(20000),
  consultant: z.string().max(200),
  budget: z.string().max(100),
  timeline: z.string().max(200),
  persona: z.enum(["stakeholder", "cfo", "legal"]).optional(),
});

type Result = { ok: true; analysis: Analysis } | { ok: false };

export const generateAnalysis = createServerFn({ method: "POST" })
  .inputValidator((d) => inputSchema.parse(d))
  .handler(async ({ data }): Promise<Result> => {
    const analysis = await generateWithAi(
      data.persona
        ? {
            brief: data.brief,
            consultant: data.consultant,
            budget: data.budget,
            timeline: data.timeline,
            persona: data.persona,
          }
        : {
            brief: data.brief,
            consultant: data.consultant,
            budget: data.budget,
            timeline: data.timeline,
          },
    );
    return analysis ? { ok: true, analysis } : { ok: false };
  });
