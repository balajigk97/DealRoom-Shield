import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { readBriefImage } from "./brief-ocr.server";

const inputSchema = z.object({ image: z.string().max(14 * 1024 * 1024).regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/) });

export const extractBriefImage = createServerFn({ method: "POST" })
  .inputValidator((data) => inputSchema.parse(data))
  .handler(async ({ data }) => readBriefImage(data.image));