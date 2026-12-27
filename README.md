# DealRoom Shield

**Write the proposal. Then attack it the way the buyer will.**

An adversarial proposal generator and negotiation war-room for freelancers and small agencies. Paste a raw client brief (or drop a PDF, Word doc, email, or screenshot) to get a tightly scoped proposal, a hostile buyer red-team audit, dollar-quantified Margin-at-Risk, interactive protective clauses, and a live 3-turn buyer sparring simulator — before you hit send.

- **Live App:** https://deal-scope-shield.lovable.app/
- **5-Minute Demo (Loom):** https://www.loom.com/share/b0edf0441c5f4d48a08c0dd157a9cfca
- **Product Plan & Build Spec:** https://docs.google.com/document/d/1L2DtjJ_gWsu7SdtfphXjx7ed7-8YKolahMW-ZP-yqLM/edit?usp=sharing

---

## The Problem

Freelancers and agencies rarely lose margin because of bad delivery — they lose **15–30% of project profit** to scope creep hiding in plain sight inside messy client briefs (*"about 40 products, that might grow"*, *"unlimited revisions until everyone is happy"*, *"while you're at it, tweak our email templates"*, *"ongoing post-launch support"*).

Generic AI proposal generators politely restate the client's brief and lock you straight into those traps.

## The Solution: 3-Agent Adversarial Orchestration

Instead of a single generic prompt, **DealRoom Shield** runs a sequential **3-agent pipeline** (with real per-stage trace timings and a zero-failure offline deterministic fallback):

1. **Agent 1 — Scope Architect**: Drafts strictly grounded deliverables, exclusions, milestones, investment summary, and assumptions. Forbidden from hallucinating numbers — every unstated date, rate, or count is explicitly flagged as `[To be confirmed]`.
2. **Agent 2 — Hostile Buyer Red-Teamer**: Reads *both* the raw brief and Agent 1's actual draft proposal through your chosen buyer persona (**Scope-Creeping Stakeholder**, **Ruthless CFO / Procurement**, or **Enterprise Legal / IT**) to expose loopholes and estimate overrun risk.
3. **Agent 3 — Contract Shield Counsel**: Writes paste-ready protective clauses and calm buyer rebuttals targeted specifically at Agent 2's attacks.

---

## Key Features

- **3-Agent Pipeline Trace & Buyer Personas** — Expandable orchestration trace showing real stage latencies (`Scope Architect → Red-Teamer → Shield Counsel`) and AI vs. local engine provenance.
- **Brief X-Ray (Interactive Redline)** — Highlights every flagged phrase directly inside the original client brief in crimson. Clicking a phrase jumps to its audit card; toggling its protective clause ON flips the highlight to emerald shielded.
- **Estimated Margin-at-Risk (\$) & 4-Axis Risk Breakdown** — Quantifies **Unshielded Exposure** vs. **Protected Margin** in real dollars based on stated/detected budget, alongside live sub-scores across *Scope Clarity*, *Revision Control*, *Timeline & Deps*, and *Commercial Safety*.
- **Clickable `[To be confirmed]` Gap Resolver** — Every amber placeholder in the proposal opens an inline popover with smart quick-fill presets or custom input, updating every view and export live while lowering deal risk (`-3 pts` per resolved gap).
- **Live 3-Turn Adversarial Buyer Sparring** — Stress-test your exact hardened proposal against the simulated buyer. Any protective clause left switched OFF is actively exploited in the buyer's opening attack, with a 1-click **Arm Clause & Re-Test** button, DealRoom Coach hints, and instant counter-responses.
- **Send-Ready Exports & Diplomatic Cover Email** — Editable cover email (**Collaborative** / **Firm** / **Executive** tones) + Pre-Kickoff Clarification Questions, plus one-click **Plain Text**, **Markdown**, **Print / Save PDF**, and client-side formatted **Word (`.docx`)** export.
- **Privacy-First Document Intake** — Drag-and-drop `.pdf`, `.docx`, `.txt`, `.eml`, `.md` (parsed 100% locally in the browser; documents never leave the device) or screenshots (`.png`, `.jpg`, `.webp` via dedicated vision OCR), plus 4-format in-memory **Try Sample Data** generators.
- **Installable PWA (iOS & Android + Offline Mode)** — Full Progressive Web App with `manifest.webmanifest`, service worker caching (`sw.js`), Apple/Android icons, native install prompt / Safari guide, and complete offline fallback parity.

---

## System Architecture

```mermaid
flowchart TB
    subgraph PWA["PWA & App Shell"]
        Manifest["public/manifest.webmanifest + icons"]
        SW["public/sw.js (Network-first HTML · Cache-first Assets)"]
        Root["src/routes/__root.tsx + InstallAppButton.tsx"]
    end

    subgraph Browser["Browser Workspace (src/routes/index.tsx)"]
        Intake["BriefInput.tsx + Persona Selector"]
        Trace["AgentTraceBar.tsx · BriefXRay.tsx"]
        Split["ProposalPane + GapInlineEditor ↔ AuditPane + RiskAnalytics"]
        Output["OnePager (.docx/MD/PDF) · ClientEmailPane · BuyerSparring"]
    end

    subgraph ClientLib["Client Domain & Offline Engine (src/lib/dealroom/)"]
        Docs["attachments.ts (pdfjs-dist · mammoth) & docx-export.ts"]
        Core["engine.ts (3-stage local fallback) · risk.ts · gaps.ts · sparring-local.ts"]
    end

    subgraph Edge["Server / Edge Runtime (TanStack Start + Nitro / Cloudflare Workers)"]
        Server["server.ts + start.ts (h3 Error Guard · CSRF Middleware)"]
        Gen["dealroom.functions.ts → dealroom.server.ts (3-Agent Pipeline)"]
        Spar["sparring.functions.ts → sparring.server.ts (Live Buyer Agent)"]
        Ocr["brief-ocr.functions.ts → brief-ocr.server.ts (Vision OCR)"]
    end

    subgraph External["External Service"]
        Gateway["Lovable AI Gateway (openai/gpt-6-astra · Strict JSON Schema)"]
    end

    Manifest & SW -.-> Root --> Intake
    Intake --> Docs
    Intake -- "Primary AI Path" --> Gen
    Intake -- "Offline / Fallback" --> Core
    Trace & Split & Output --> Core & Docs
    Output -- "Primary AI Path" --> Spar
    Docs -- "JPEG Data URL" --> Ocr
    Server --> Gen & Spar & Ocr --> Gateway
```

---

## Tech Stack

- **Framework & Runtime:** React 19, TypeScript 5.8, TanStack Start, TanStack Router, TanStack Query, Vite 8, Nitro (Cloudflare Workers target)
- **Styling & UI:** Tailwind CSS v4 (`oklch` design tokens), shadcn/ui (Radix UI), Lucide icons, Sonner toasts
- **AI Orchestration:** `@lovable.dev/ai-gateway` (`openai/gpt-6-astra` with strict JSON Schema output) + Zod v4 validation + deterministic browser fallback
- **Client-Side Document Tools:** `pdfjs-dist`, `mammoth`, `docx`, `pdf-lib` (lazy-loaded in event handlers)
- **Quality & Testing:** Vitest + Testing Library (33 unit & routing tests), type-aware Oxlint, Prettier

---

## Local Development

```sh
git clone https://github.com/balajigk97/DealRoom-Shield.git
cd DealRoom-Shield
bun install        # or npm install
npm run dev        # starts on http://localhost:8080
```

### Verification Commands

```sh
npm run test       # Run Vitest suite (33 tests)
npm run lint       # Run type-aware Oxlint
npx tsc --noEmit   # Strict TypeScript check
npm run build      # Production client + SSR + Cloudflare Worker build
```

---

## Lovable Project

This repository is synced with [Lovable](https://lovable.dev/projects/59e7fe0f-51e0-43e9-899c-21a0ce3022c8) — pushes to `main` automatically sync back to the live app at https://deal-scope-shield.lovable.app/.
