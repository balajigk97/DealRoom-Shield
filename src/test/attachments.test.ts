import { describe, expect, it } from "vitest";
import { MAX_FILE_BYTES, joinPdfText, prepareExtractedText, validateAttachment } from "@/lib/dealroom/attachments";

describe("brief attachments", () => {
  it.each(["pdf", "docx", "txt", "eml", "md", "png", "jpg", "jpeg", "webp", "PDF"])("accepts a %s file", (extension) => {
    expect(validateAttachment({ name: `brief.${extension}`, size: 100 })).toBeNull();
  });
  it("accepts 10 MB but rejects anything larger", () => {
    expect(validateAttachment({ name: "brief.pdf", size: MAX_FILE_BYTES })).toBeNull();
    expect(validateAttachment({ name: "brief.pdf", size: MAX_FILE_BYTES + 1 })).toContain("10 MB");
  });
  it("rejects unsupported files", () => {
    expect(validateAttachment({ name: "brief.exe", size: 100 })).toContain("Unsupported file");
  });
  it("rejects empty files", () => {
    expect(validateAttachment({ name: "brief.txt", size: 0 })).toContain("empty");
  });
  it("preserves extracted prices and traps for review", () => {
    expect(prepareExtractedText("  Budget $25,000. Unlimited revisions.  ").text).toBe("Budget $25,000. Unlimited revisions.");
  });
  it("warns rather than silently discarding text beyond the brief limit", () => {
    const result = prepareExtractedText("a".repeat(20001));
    expect(result.text).toHaveLength(20000);
    expect(result.warning).toContain("20,000");
  });
  it("never replaces the brief with empty extracted text", () => {
    expect(() => prepareExtractedText(" \n ")).toThrow("No readable text");
  });
  it("keeps scope-creep phrases intact across wrapped PDF lines", () => {
    expect(joinPdfText([
      { text: "We need unlimited", y: 300, height: 11 },
      { text: "revisions until everyone is happy.", y: 285, height: 11 },
      { text: "Ongoing post-launch support.", y: 255, height: 11 },
    ])).toBe("We need unlimited revisions until everyone is happy.\n\nOngoing post-launch support.");
  });
});