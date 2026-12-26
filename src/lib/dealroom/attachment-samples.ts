import { SAMPLE_INPUT } from "./sample";

export type SampleFormat = "email" | "pdf" | "docx" | "image";
export const SAMPLE_DOCUMENT_TEXT = `From: Dana, Head of Marketing, Harlow & Finch
Subject: Website redesign - proposal needed ASAP

We have $25,000 set aside to redesign our website before the trade show at the end of March.

Please include a new homepage, about page, blog, contact form and product pages for about 40 products (that might grow). We want the HubSpot CRM integrated, plus minor API tweaks included for our old inventory system, which nobody fully understands.

Marketing has some copy. Can you polish it and write the rest? A few photos may need reshooting.

Our CEO, sales team and legal will all provide feedback. We need unlimited revisions until everyone is happy.

While you are at it, please tweak the email templates. A customer portal might be phase 2, but please make the website ready for it now.

We also expect ongoing post-launch support in case anything breaks. Please send the proposal by Friday.

Thanks!
Dana`;

function wrapLines(text: string, width: number) {
  return text.split("\n").flatMap((paragraph) => {
    if (!paragraph) return [""];
    const lines: string[] = [];
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      if (line && (line + " " + word).length > width) {
        lines.push(line);
        line = word;
      } else line = line ? `${line} ${word}` : word;
    }
    lines.push(line);
    return lines;
  });
}

/** Real files made in memory, then handed to the same reader as visitor uploads. */
export async function createSampleFile(format: SampleFormat): Promise<File> {
  if (format === "email") return new File([SAMPLE_INPUT.brief], "sample-client-email.eml", { type: "message/rfc822" });
  if (format === "pdf") {
    const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
    const pdf = await PDFDocument.create();
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const page = pdf.addPage([612, 792]);
    page.drawText("HARLOW & FINCH / CLIENT BRIEF", { x: 48, y: 742, size: 16, font, color: rgb(0.15, 0.2, 0.28) });
    wrapLines(SAMPLE_DOCUMENT_TEXT, 83).forEach((line, i) => {
      page.drawText(line, { x: 48, y: 708 - i * 15, size: 11, font });
    });
    const bytes = await pdf.save();
    return new File([new Uint8Array(bytes).buffer], "sample-client-brief.pdf", { type: "application/pdf" });
  }
  if (format === "docx") {
    const { Document, Packer, Paragraph, TextRun } = await import("docx");
    const doc = new Document({ sections: [{ children: SAMPLE_DOCUMENT_TEXT.split("\n").map((line) => new Paragraph({ children: [new TextRun(line)] })) }] });
    const blob = await Packer.toBlob(doc);
    return new File([blob], "sample-client-brief.docx", { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  }
  const lines = wrapLines(SAMPLE_DOCUMENT_TEXT, 86);
  const canvas = document.createElement("canvas");
  canvas.width = 1120;
  canvas.height = 150 + lines.length * 27;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser could not make the sample screenshot. Try Raw Email instead.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#e9edf3";
  ctx.fillRect(0, 0, canvas.width, 82);
  ctx.fillStyle = "#253246";
  ctx.font = "bold 26px Arial";
  ctx.fillText("Inbox / Client email", 40, 51);
  ctx.font = "22px Arial";
  lines.forEach((line, i) => ctx.fillText(line, 40, 125 + i * 27));
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error("Could not make the screenshot. Try Raw Email instead.")), "image/png"));
  return new File([blob], "sample-client-email.png", { type: "image/png" });
}