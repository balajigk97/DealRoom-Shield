import type { Analysis, Trap } from "./types";

function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return slug || "dealroom-shield";
}

/**
 * Generates a formatted Word (.docx) proposal in the browser using lazy-imported `docx`.
 * Called only from browser click handlers so nothing leaves the user's device.
 */
export async function downloadProposalDocx(
  analysis: Analysis,
  clauses: Trap[],
  consultant: string,
  score: number,
): Promise<void> {
  const {
    AlignmentType,
    BorderStyle,
    Document,
    HeadingLevel,
    Packer,
    Paragraph,
    ShadingType,
    Table,
    TableCell,
    TableRow,
    TextRun,
    WidthType,
  } = await import("docx");

  const p = analysis.proposal;
  const title = consultant.trim() ? `${consultant.trim()} — Scoped Proposal` : "Scoped Project Proposal";
  const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

  const heading = (text: string) =>
    new Paragraph({
      text,
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 260, after: 100 },
      border: {
        bottom: { color: "CBD5E1", size: 6, style: BorderStyle.SINGLE, space: 4 },
      },
    });

  const bullet = (text: string) =>
    new Paragraph({
      bullet: { level: 0 },
      spacing: { after: 80 },
      children: [new TextRun({ text, size: 21, color: "1E293B" })],
    });

  const milestoneRows = [
    new TableRow({
      children: [
        new TableCell({
          shading: { type: ShadingType.CLEAR, fill: "1E293B" },
          children: [
            new Paragraph({
              children: [new TextRun({ text: "Milestone", bold: true, color: "FFFFFF", size: 20 })],
            }),
          ],
        }),
        new TableCell({
          shading: { type: ShadingType.CLEAR, fill: "1E293B" },
          children: [
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              children: [new TextRun({ text: "Target", bold: true, color: "FFFFFF", size: 20 })],
            }),
          ],
        }),
      ],
    }),
    ...p.milestones.map(
      (m) =>
        new TableRow({
          children: [
            new TableCell({
              children: [new Paragraph({ children: [new TextRun({ text: m.label, size: 20 })] })],
            }),
            new TableCell({
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [new TextRun({ text: m.when, bold: true, size: 20 })],
                }),
              ],
            }),
          ],
        }),
    ),
  ];

  const children = [
    new Paragraph({
      spacing: { after: 60 },
      children: [new TextRun({ text: title, bold: true, size: 34, color: "0F172A" })],
    }),
    new Paragraph({
      spacing: { after: 220 },
      children: [
        new TextRun({
          text: `Prepared ${today}  ·  DealRoom Shield Risk Score: ${score}/100  ·  ${clauses.length} Protective ${clauses.length === 1 ? "Clause" : "Clauses"}`,
          size: 18,
          color: "64748B",
        }),
      ],
    }),
    heading("Executive Summary"),
    new Paragraph({
      spacing: { after: 140 },
      children: [new TextRun({ text: p.executiveSummary, size: 21, color: "1E293B" })],
    }),
    heading("In-Scope Deliverables"),
    ...p.inScope.map(bullet),
    heading("Explicit Out-of-Scope Exclusions"),
    ...p.outOfScope.map(bullet),
    ...(clauses.length > 0
      ? [
          heading("Protective Clauses"),
          ...clauses.map(
            (c) =>
              new Paragraph({
                spacing: { after: 110 },
                shading: { type: ShadingType.CLEAR, fill: "ECFDF5" },
                indent: { left: 140, right: 140 },
                children: [
                  new TextRun({ text: `${c.clauseTitle}. `, bold: true, size: 21, color: "065F46" }),
                  new TextRun({ text: c.clause, size: 21, color: "1E293B" }),
                ],
              }),
          ),
        ]
      : []),
    heading("Timeline & Milestones"),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: milestoneRows,
    }),
    heading("Investment Summary"),
    ...p.investment.map(bullet),
    heading("Assumptions"),
    ...p.assumptions.map(bullet),
  ];

  const doc = new Document({
    creator: consultant.trim() || "DealRoom Shield",
    title,
    sections: [{ children }],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${slugify(consultant || "proposal")}-proposal.docx`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
