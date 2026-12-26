import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FileText, FlaskConical, Image, Loader2, Paperclip, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { extractBriefImage } from "@/lib/brief-ocr.functions";
import { createSampleFile, type SampleFormat } from "@/lib/dealroom/attachment-samples";
import { ACCEPTED_FILES, extractDocumentText, fileExtension, imageToDataUrl, prepareExtractedText, readableSize, validateAttachment } from "@/lib/dealroom/attachments";
import { SAMPLE_INPUT } from "@/lib/dealroom/sample";
import { cn } from "@/lib/utils";

const FORMATS: { id: SampleFormat; label: string; detail: string }[] = [
  { id: "email", label: "Raw Email", detail: ".eml / text · messy client email" },
  { id: "pdf", label: "Sample PDF Brief", detail: ".pdf · real PDF text extraction" },
  { id: "docx", label: "Sample Word Doc", detail: ".docx · real Word text extraction" },
  { id: "image", label: "Sample Screenshot", detail: ".png · AI text extraction" },
];
const OCR_FALLBACK = "AI image reading is unavailable right now. Paste the image’s text yourself, or try Raw Email, PDF or Word sample data.";

interface Props {
  value: string;
  disabled: boolean;
  onChange: (text: string) => void;
  onSample: () => void;
  onBusyChange: (busy: boolean) => void;
}

export function BriefInput({ value, disabled, onChange, onSample, onBusyChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [attached, setAttached] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dragging, setDragging] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const runOcr = useServerFn(extractBriefImage);
  const ocr = useMutation({ mutationFn: (image: string) => runOcr({ data: { image } }) });
  const locked = busy || disabled;

  const read = async (file: File) => {
    const validation = validateAttachment(file);
    if (validation) { setError(validation); return; }
    setAttached(file);
    let text: string;
    if (["png", "jpg", "jpeg", "webp"].includes(fileExtension(file.name))) {
      try {
        const image = await imageToDataUrl(file);
        const result = await ocr.mutateAsync(image);
        if (!result.ok) throw new Error(OCR_FALLBACK);
        text = result.text;
      } catch {
        throw new Error(OCR_FALLBACK);
      }
    } else {
      try { text = await extractDocumentText(file); }
      catch { throw new Error("We couldn’t read this file. It may be damaged or password-protected. Try another file or paste its text."); }
    }
    const prepared = prepareExtractedText(text);
    onChange(prepared.text);
    setNotice(prepared.warning || "Text loaded — review and edit it before generating.");
  };

  const process = async (fileOrFormat: File | SampleFormat) => {
    if (locked) return;
    setError("");
    setNotice("");
    setBusy(true);
    onBusyChange(true);
    try {
      if (typeof fileOrFormat === "string") {
        setPickerOpen(false);
        if (fileOrFormat === "email") {
          setAttached(null);
          onSample();
          onChange(SAMPLE_INPUT.brief);
          return;
        }
        const file = await createSampleFile(fileOrFormat);
        await read(file);
        onSample();
      } else await read(fileOrFormat);
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn’t read this file. Please paste the text instead.");
    } finally {
      setBusy(false);
      onBusyChange(false);
    }
  };

  return (
    <div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <Label htmlFor="brief" className="text-sm font-semibold">Client brief, email or RFP notes</Label>
        <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" size="sm" disabled={locked}
              className="min-h-11 border-risk-medium/40 bg-risk-medium-soft font-semibold text-risk-medium hover:bg-risk-medium-soft/70 hover:text-risk-medium">
              <FlaskConical /> Try Sample Data
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-72 max-w-[calc(100vw-2rem)] p-2">
            <p className="px-3 py-2 text-sm font-semibold">Pick a format to test:</p>
            {FORMATS.map((format) => (
              <button type="button" key={format.id} onClick={() => process(format.id)}
                className="flex min-h-14 w-full items-center gap-3 rounded-sm px-3 py-2 text-left hover:bg-accent focus-visible:bg-accent focus-visible:outline-hidden">
                {format.id === "image" ? <Image className="size-4 shrink-0" /> : <FileText className="size-4 shrink-0" />}
                <span><span className="block text-sm font-medium">{format.label}</span><span className="block text-xs text-muted-foreground">{format.detail}</span></span>
              </button>
            ))}
          </PopoverContent>
        </Popover>
      </div>
      <Textarea id="brief" value={value} onChange={(event) => onChange(event.target.value)} disabled={busy}
        placeholder="Paste the raw brief here — messy is fine." className="mt-3 min-h-44 resize-y text-sm leading-relaxed" maxLength={20000} />
      <div className={cn("mt-3 rounded-md border border-dashed border-border bg-background px-3 py-2.5", dragging && "border-primary bg-accent")}
        onDragOver={(event) => { event.preventDefault(); if (!locked) setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={async (event) => {
          event.preventDefault(); setDragging(false);
          if (locked) return;
          if (event.dataTransfer.files.length !== 1) { setError("Please attach one file at a time."); return; }
          const file = event.dataTransfer.files[0];
          if (file) await process(file);
        }}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-xs font-medium"><Upload className="size-4 shrink-0" /> Drop a file or attach one</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">PDF, DOCX, TXT, EML, MD or image · up to 10 MB</p>
          </div>
          <Button type="button" variant="outline" size="sm" disabled={locked} className="min-h-11" onClick={() => inputRef.current?.click()}><Paperclip /> Attach File</Button>
        </div>
        <input ref={inputRef} type="file" accept={ACCEPTED_FILES} aria-label="Attach brief file" className="hidden" disabled={locked}
          onChange={async (event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) await process(file); }} />
        {attached && (
          <div className="mt-2 flex min-w-0 items-center gap-2 rounded-sm border border-border bg-card px-2 py-1.5 text-xs">
            <FileText className="size-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate" title={attached.name}>{attached.name}</span>
            <span className="shrink-0 rounded-sm bg-muted px-1.5 py-0.5 font-mono text-[10px] uppercase">{fileExtension(attached.name)}</span>
            <span className="shrink-0 text-muted-foreground">{readableSize(attached.size)}</span>
            <button type="button" aria-label="Remove attached file" disabled={locked} className="grid size-9 shrink-0 place-items-center rounded-sm hover:bg-accent disabled:opacity-40"
              onClick={() => { setAttached(null); setError(""); setNotice("Attachment removed. Your editable brief text has been kept."); }}><X className="size-4" /></button>
          </div>
        )}
        {busy && <p role="status" className="mt-2 flex items-center gap-2 text-xs"><Loader2 className="size-4 animate-spin" /> Reading file...</p>}
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">Documents are read on your device. Images are sent to Lovable AI to read their text. Extracted text replaces the brief above.</p>
      {error && <p role="alert" className="mt-2 text-xs leading-relaxed text-risk-high">{error}</p>}
      {notice && <p role="status" className="mt-2 text-xs leading-relaxed text-muted-foreground">{notice}</p>}
    </div>
  );
}