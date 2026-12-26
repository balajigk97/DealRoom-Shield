export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_BRIEF_CHARS = 20000;
export const ACCEPTED_FILES = ".pdf,.docx,.txt,.eml,.md,.png,.jpg,.jpeg,.webp";
const EXTENSIONS = new Set(ACCEPTED_FILES.split(",").map((ext) => ext.slice(1)));

export function fileExtension(name: string) {
  return name.split(".").at(-1)?.toLowerCase() ?? "";
}

export function validateAttachment(file: { name: string; size: number }): string | null {
  if (!EXTENSIONS.has(fileExtension(file.name))) return "Unsupported file. Choose PDF, DOCX, TXT, EML, MD, PNG, JPG or WebP.";
  if (file.size > MAX_FILE_BYTES) return "This file is too large. Choose a file of 10 MB or less.";
  if (file.size === 0) return "This file is empty. Please choose another file.";
  return null;
}

export function readableSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function prepareExtractedText(text: string) {
  const cleaned = text.trim();
  if (!cleaned) throw new Error("No readable text found. For scanned PDFs, attach a screenshot instead, or paste the text yourself.");
  return {
    text: cleaned.slice(0, MAX_BRIEF_CHARS),
    warning: cleaned.length > MAX_BRIEF_CHARS ? "Only the first 20,000 characters were loaded. Review the brief before generating." : "",
  };
}

/** Join wrapped lines without splitting a phrase; retain larger paragraph gaps. */
export function joinPdfText(items: { text: string; y: number; height: number }[]) {
  let text = "";
  let previous: { y: number; height: number } | undefined;
  for (const item of items) {
    if (!item.text.trim()) continue;
    const paragraph = previous && Math.abs(previous.y - item.y) > Math.max(previous.height, item.height) * 1.8;
    text += (text ? paragraph ? "\n\n" : " " : "") + item.text.trim();
    previous = item;
  }
  return text;
}

/** Called only from browser event handlers. Documents never leave the browser. */
export async function extractDocumentText(file: File): Promise<string> {
  const ext = fileExtension(file.name);
  if (["txt", "md", "eml"].includes(ext)) return file.text();
  const data = await file.arrayBuffer();
  if (ext === "docx") {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ arrayBuffer: data });
    return result.value;
  }
  if (ext === "pdf") {
    const pdfjs = await import("pdfjs-dist");
    const { default: workerUrl } = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
    const task = pdfjs.getDocument({ data });
    try {
      const pdf = await task.promise;
      let text = "";
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        text += joinPdfText(content.items.flatMap((item) => "str" in item ? [{ text: item.str, y: item.transform[5] ?? 0, height: item.height }] : [])) + "\n";
        page.cleanup();
        if (text.length > MAX_BRIEF_CHARS) break;
      }
      return text;
    } finally {
      await task.destroy();
    }
  }
  throw new Error("This file type cannot be read as a document.");
}

/** Compress a decoded image before sending it to the OCR server function. */
export async function imageToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Your browser could not read this image. Please paste its text instead.");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.9);
  } finally {
    bitmap.close();
  }
}