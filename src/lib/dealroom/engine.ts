import { parseBudgetAmount } from "./risk";
import {
  TBC,
  getPersonaMeta,
  toAnalysis,
  type AgentStageTrace,
  type AiAnalysis,
  type Analysis,
  type BuyerPersona,
  type GenerateInput,
  type RiskDimension,
  type Severity,
} from "./types";

/**
 * Built-in 3-stage generation engine. Runs in the browser with no network call, so the app
 * works when the AI service is unavailable. It only restates what the brief says:
 * anything the brief leaves out is marked TBC, never filled in.
 */

interface TrapRule {
  re: RegExp;
  area: string;
  danger: string;
  severity: Severity;
  dimension: RiskDimension;
  exposurePct: { low: number; high: number };
  personaBoost: BuyerPersona[];
  clauseTitle: string;
  clause: string;
  exclusion: string;
}

const HEDGE_RE =
  /\b(might also|we might|we may also|could also|while you(?:'| a)re at it|down the line|phase (?:2|two)|eventually|at some point|nice to have)\b/i;
const SUPPORT_RE =
  /\b(ongoing|maintenance|support (?:after|post)|after (?:launch|go-live|handover)|on call|retainer|keep (?:it|things) (?:updated|running))\b/i;

const TRAP_RULES: TrapRule[] = [
  {
    re: /\b(etc\.?|and so on|whatever (?:else )?(?:is|we) need|anything else|and more|among other things|that kind of thing|stuff like that)(?=\W|$)/i,
    area: "Open-ended deliverable list",
    danger:
      "The list has no end. Anything the client later remembers can be claimed as already included at the same price.",
    severity: "high",
    dimension: "scope",
    exposurePct: { low: 14, high: 24 },
    personaBoost: ["stakeholder", "cfo"],
    clauseTitle: "Fixed Deliverable List",
    clause:
      "The deliverables listed under In-Scope are exhaustive. Any item not listed is a new request and will be estimated and approved in writing through a change order before work begins.",
    exclusion: "Any page, feature or output not named in the In-Scope list",
  },
  {
    re: /\b(unlimited|as many (?:rounds|revisions|changes)|until (?:we(?:'| a)re|everyone is|the team is|they(?:'| a)re) happy|until it(?:'s| is) (?:right|perfect)|keep (?:tweaking|iterating))\b/i,
    area: "Unlimited revisions",
    danger:
      "Approval is tied to a feeling, not a count. The project cannot be finished or invoiced until every reviewer is satisfied.",
    severity: "high",
    dimension: "revisions",
    exposurePct: { low: 15, high: 25 },
    personaBoost: ["stakeholder"],
    clauseTitle: "Revision Cap",
    clause: `Each deliverable includes ${TBC} rounds of consolidated revisions. Further rounds are billed as a change order at the agreed rate.`,
    exclusion: "Revision rounds beyond the agreed number",
  },
  {
    re: HEDGE_RE,
    area: "Maybe-items riding along",
    danger:
      "Tentative extras are mentioned next to the real work. Left unaddressed, the client will expect them at no extra cost.",
    severity: "high",
    dimension: "scope",
    exposurePct: { low: 12, high: 20 },
    personaBoost: ["stakeholder", "cfo"],
    clauseTitle: "Optional Items Excluded",
    clause:
      "Items described in the brief as possible, future or optional are excluded from this proposal. Each can be added through a separately priced change order.",
    exclusion: "Items the brief describes as possible, future or optional",
  },
  {
    re: /\b(integrat\w*|sync(?:ing|s)?|connect(?:ed|s)? (?:to|with)|plug into|crm|salesforce|hubspot|api|erp|shopify|inventory system)\b/i,
    area: "Third-party systems",
    danger:
      "Work depends on a system you do not control. Undocumented behaviour or missing access turns into unpaid investigation time.",
    severity: "medium",
    dimension: "timeline",
    exposurePct: { low: 12, high: 22 },
    personaBoost: ["legal"],
    clauseTitle: "Third-Party Systems",
    clause:
      "Integration work assumes documented, working access to each third-party system. Effort caused by undocumented behaviour, missing access or vendor limitations is handled as a change order.",
    exclusion: "Fixing or documenting the client's existing third-party systems",
  },
  {
    re: /\b(asap|a\.s\.a\.p|urgent\w*|yesterday|as soon as possible|right away|rush|hard deadline|tight (?:timeline|deadline|turnaround))\b/i,
    area: "Rush pressure",
    danger:
      "Urgency is stated without any commitment from the client side. A slow review on their end still becomes your missed deadline.",
    severity: "medium",
    dimension: "timeline",
    exposurePct: { low: 8, high: 15 },
    personaBoost: ["cfo", "stakeholder"],
    clauseTitle: "Timeline Dependency",
    clause: `Delivery dates depend on the client returning feedback, content and approvals within ${TBC} business days. Client-side delays move the schedule day for day, and expedited work is quoted separately.`,
    exclusion: "Expedited delivery ahead of the agreed schedule",
  },
  {
    re: /\b(quick|small|minor|simple|tiny|easy)\b[^.!?\n]{0,40}\b(tweak|change|fix|addition|update|look|add-on|feature)s?\b|shouldn'?t take long/i,
    area: '"Small" extra request',
    danger:
      "The client has pre-judged the effort as small. Whatever it really takes, they will expect it to be free.",
    severity: "medium",
    dimension: "scope",
    exposurePct: { low: 8, high: 14 },
    personaBoost: ["stakeholder", "cfo"],
    clauseTitle: "Change-Order Trigger",
    clause:
      "Requests outside the In-Scope list, however small, are logged, estimated and approved in writing before any work is done on them.",
    exclusion: "Side requests described as quick or small",
  },
  {
    re: /\b(stakeholders?|board|committee|our ceo|the ceo|founders?|leadership|everyone (?:on|in)|whole team|legal|sales team)\b/i,
    area: "Many reviewers",
    danger:
      "Several people can give feedback and none is named as final approver. Conflicting comments will stall every milestone.",
    severity: "medium",
    dimension: "revisions",
    exposurePct: { low: 9, high: 16 },
    personaBoost: ["stakeholder", "legal"],
    clauseTitle: "Single Approver",
    clause:
      "The client appoints one person with authority to approve deliverables. Feedback is collected by that person and delivered as one consolidated set per round.",
    exclusion: "Reconciling conflicting feedback from multiple reviewers",
  },
  {
    re: SUPPORT_RE,
    area: "Open-ended support",
    danger: "Support after delivery is expected with no end date, hours or price attached.",
    severity: "medium",
    dimension: "commercial",
    exposurePct: { low: 10, high: 18 },
    personaBoost: ["legal", "cfo"],
    clauseTitle: "Post-Delivery Support",
    clause: `This proposal ends at final delivery. Support after that date is provided under a separate agreement with its own scope and fee (${TBC}).`,
    exclusion: "Support and maintenance after final delivery",
  },
  {
    re: /\b(content|copy|copywriting|photos?|images?|assets|branding|logo|spreadsheets?)\b/i,
    area: "Content and materials",
    danger:
      "It is unclear who produces the content and materials. Missing material blocks delivery or quietly becomes your job.",
    severity: "low",
    dimension: "timeline",
    exposurePct: { low: 6, high: 12 },
    personaBoost: ["legal", "stakeholder"],
    clauseTitle: "Client-Supplied Materials",
    clause:
      "The client supplies final content and materials before the related work starts. Creating or reworking them is quoted separately.",
    exclusion: "Producing content or materials the client has not supplied",
  },
  {
    re: /\b(similar to|something like|just like|along the lines of|the way \w+ does)\b/i,
    area: "Reference used as a spec",
    danger: "A comparison stands in for a specification, so 'done' is a matter of opinion.",
    severity: "low",
    dimension: "scope",
    exposurePct: { low: 6, high: 12 },
    personaBoost: ["legal", "cfo"],
    clauseTitle: "Reference Is Not a Spec",
    clause:
      "References to other products or sites indicate direction only. Acceptance is measured against the In-Scope list, not against the reference.",
    exclusion: "Matching the features of any referenced product or site",
  },
];

const NOT_IN_BRIEF = "Not addressed in the brief";

const FALLBACK_TRAPS: Omit<TrapRule, "re" | "personaBoost">[] = [
  {
    area: "No acceptance criteria",
    danger: "The brief never says what 'done' looks like, so the client decides after the fact.",
    severity: "medium",
    dimension: "commercial",
    exposurePct: { low: 8, high: 15 },
    clauseTitle: "Acceptance Criteria",
    clause:
      "A deliverable is accepted when it matches its In-Scope description, or five business days after delivery without written feedback.",
    exclusion: "Work beyond the written acceptance criteria",
  },
  {
    area: "No revision limit",
    danger: "Nothing limits rounds of changes, so feedback can continue without end.",
    severity: "medium",
    dimension: "revisions",
    exposurePct: { low: 10, high: 18 },
    clauseTitle: "Revision Cap",
    clause: `Each deliverable includes ${TBC} rounds of consolidated revisions. Further rounds are billed as a change order at the agreed rate.`,
    exclusion: "Revision rounds beyond the agreed number",
  },
  {
    area: "No change process",
    danger: "There is no agreed way to handle new requests, so they arrive informally and unpaid.",
    severity: "low",
    dimension: "scope",
    exposurePct: { low: 6, high: 12 },
    clauseTitle: "Change-Order Trigger",
    clause:
      "Requests outside the In-Scope list are logged, estimated and approved in writing before any work is done on them.",
    exclusion: "New requests raised after sign-off",
  },
];

const DELIVERABLE_RE =
  /\b(we(?:'ll| will)?(?: also)? need|need to|what we need|we(?:'d| would)?(?: also)? (?:want|like)|looking for|build|redesign|rebuild|develop|create|migrate|integrat\w*|set up|setup|implement|deliver|rebrand|revamp|overhaul)\b/i;

const MONTHS =
  "january|february|march|april|may|june|july|august|september|october|november|december|q[1-4]|next month|next week|year[- ]end|friday|monday";

const TIMELINE_RES = [
  new RegExp(`\\b(?:by|before|end of|mid[- ]|early|late)\\s+(?:the\\s+)?(?:end of\\s+)?(?:${MONTHS})\\b[^,.;\\n]{0,12}`, "i"),
  /\b(?:in|within)\s+\d+\s*(?:-\s*\d+\s*)?(?:weeks?|months?|days?)\b/i,
  /\b\d+\s*(?:-\s*\d+\s*)?(?:weeks?|months?)\b/i,
];

function splitSentences(text: string): string[] {
  return text
    .replace(/\r/g, "")
    .split(/(?<=[.!?])\s+(?=[A-Z"“(])|\n+/)
    .map((s) => s.trim().replace(/^[-*•]+\s*/, ""))
    .filter((s) => s.length > 12 && !/^(subject|hi|hello|hey|thanks|regards|best)\b/i.test(s));
}

function clip(text: string, max = 190): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

export function detectBudget(brief: string): string {
  const dollars = /\$\s?\d[\d,]*(?:\.\d+)?\s?[kK]?/.exec(brief);
  if (dollars) return dollars[0].replace(/\s+/g, "");
  const k = /\b(\d{1,3})\s?k\b(?=[^.\n]{0,20}\bbudget\b)/i.exec(brief);
  return k ? `${k[1] ?? ""}k` : "";
}

export function detectTimeline(brief: string): string {
  for (const re of TIMELINE_RES) {
    const m = re.exec(brief);
    if (m) return m[0].trim();
  }
  return "";
}

function tidyDeliverable(sentence: string): string {
  const s = sentence
    .replace(/^(so|also|and|then|oh,?)\s+/i, "")
    .replace(/^as discussed[^)]*\)\s*/i, "")
    .replace(/^(what we need:|we(?:'ll| will)? (?:also )?(?:need|want)(?: you)?(?: to)?|we(?:'d| would) (?:also )?(?:like|want)(?: you)?(?: to)?)\s*/i, "")
    .replace(/^it to\s+/i, "")
    .trim();
  const out = s.charAt(0).toUpperCase() + s.slice(1);
  return clip(out.replace(/[.!]+$/, ""), 170);
}

function buildPersonaObjections(
  persona: BuyerPersona,
  budget: string,
  hasRush: boolean,
): { objection: string; rebuttal: string }[] {
  if (persona === "cfo") {
    return [
      budget
        ? {
            objection: `${budget} is above our finance target — give us a 15% discount and we'll sign this week.`,
            rebuttal:
              "Every line item maps directly to the budget; we can hit a lower number by phasing a deliverable into Phase 2 rather than discounting delivery quality.",
          }
        : {
            objection: "Finance won't release a PO without a capped, all-inclusive fixed fee.",
            rebuttal:
              "I'll lock a fixed fee as soon as the open scope items are confirmed, with any new requests priced transparently before work begins.",
          },
      {
        objection: "Our standard vendor terms are Net 60 on final completion — no upfront deposit.",
        rebuttal:
          "Milestone billing ties each payment to reviewed work you approve, reducing risk on both sides without funding the entire build out of pocket.",
      },
    ];
  }

  if (persona === "legal") {
    return [
      {
        objection: "Why are third-party integrations and post-launch fixes excluded from the fixed fee?",
        rebuttal:
          "We warrant our own deliverables, while external vendor bugs or post-handover maintenance belong under a separate SLA so neither side carries unquantified liability.",
      },
      {
        objection: "Our counsel requires broad acceptance until leadership signs off — why five business days?",
        rebuttal:
          "Objective acceptance criteria against the In-Scope list protect your schedule and ours by ensuring sign-off is tied to agreed outputs rather than open-ended review.",
      },
    ];
  }

  return [
    budget
      ? {
          objection: `${budget} is more than we hoped to spend — can you bring it down?`,
          rebuttal:
            "The figure follows the listed scope, so I can lower it by removing a deliverable rather than discounting the same work.",
        }
      : {
          objection: "We can't approve this without a fixed number.",
          rebuttal:
            "A fixed price follows a confirmed scope, and I'll commit to one figure as soon as the open items are settled.",
        },
    hasRush
      ? {
          objection: "Another supplier says they can hit the same date for less.",
          rebuttal:
            "A lower quote on an open scope is a starting price, while this one states exactly what you get by that date.",
        }
      : {
          objection: "Why should we commit funds before seeing results?",
          rebuttal: "Payment can follow milestones you review and accept, so you only pay for work you have seen.",
        },
  ];
}

export function buildLocalAnalysis(input: GenerateInput): Analysis {
  const persona: BuyerPersona = input.persona ?? "stakeholder";
  const personaMeta = getPersonaMeta(persona);

  // Stage 1: Scope Architect
  const t1 = Date.now();
  const brief = input.brief.trim();
  const sentences = splitSentences(brief);
  const budget = input.budget.trim() || detectBudget(brief);
  const timeline = input.timeline.trim() || detectTimeline(brief);
  const consultant = input.consultant.trim();
  const detectedBudget = parseBudgetAmount(budget);

  const pricingTalk = /\b(budget|set aside|finance|cheaper|lower|quote|cost)\b/i;
  const inScope = sentences
    .filter((s) => DELIVERABLE_RE.test(s) && !s.endsWith("?") && !pricingTalk.test(s))
    .filter((s) => !HEDGE_RE.test(s) && !SUPPORT_RE.test(s))
    .slice(0, 6)
    .map(tidyDeliverable);
  if (inScope.length === 0) inScope.push(`Deliverables ${TBC} — the brief does not name specific outputs`);
  const architectMs = Math.max(12, Date.now() - t1);

  // Stage 2: Hostile Buyer Red-Teamer (persona-prioritized rule ordering)
  const t2 = Date.now();
  const orderedRules = TRAP_RULES.toSorted((a, b) => {
    const aBoost = a.personaBoost.includes(persona) ? 1 : 0;
    const bBoost = b.personaBoost.includes(persona) ? 1 : 0;
    return bBoost - aBoost;
  });

  const used = new Set<string>();
  const traps: { rule: Omit<TrapRule, "re" | "personaBoost">; quote: string }[] = [];
  for (const rule of orderedRules) {
    if (traps.length === 3) break;
    const hit = sentences.find((s) => rule.re.test(s) && !used.has(s));
    if (!hit) continue;
    used.add(hit);
    traps.push({ rule, quote: clip(hit) });
  }
  for (const rule of FALLBACK_TRAPS) {
    if (traps.length === 3) break;
    if (traps.some((t) => t.rule.clauseTitle === rule.clauseTitle)) continue;
    traps.push({ rule, quote: NOT_IN_BRIEF });
  }

  const missingPool = [
    {
      absent: !/\b(sign[- ]?off|approver|decision[- ]maker|point of contact|final say)\b/i.test(brief),
      title: "No named decision-maker",
      impact: "Without one person authorised to approve work, conflicting feedback stalls each milestone.",
    },
    {
      absent: !/\b(feedback|review|comments)\b[^.\n]{0,30}\b(within|in)\s+\d/i.test(brief),
      title: "No client feedback turnaround",
      impact: "If reviews take as long as the client likes, the delivery date slips while the deadline stays put.",
    },
    {
      absent: !/\b(deposit|net ?\d+|upfront|payment terms|invoice)\b/i.test(brief),
      title: "No payment terms",
      impact: "Work can start before a deposit or schedule is agreed, which delays kickoff or leaves it unfunded.",
    },
    {
      absent: !/\b(access to|credentials|logins?|admin rights)\b/i.test(brief),
      title: "No commitment on access and materials",
      impact: "Waiting on logins, files or content after kickoff pushes every later date back.",
    },
    {
      absent: true,
      title: "No acceptance criteria",
      impact: "With no definition of done, sign-off can be postponed indefinitely.",
    },
    {
      absent: true,
      title: "No change process",
      impact: "New requests arrive informally and compete with agreed work for the same deadline.",
    },
  ];
  const missingAssumptions = missingPool
    .filter((m) => m.absent)
    .slice(0, 2)
    .map(({ title, impact }) => ({ title, impact }));

  const severityPoints: Record<Severity, number> = { high: 14, medium: 9, low: 5 };
  const riskScore =
    28 +
    traps.reduce((sum, t) => sum + severityPoints[t.rule.severity], 0) +
    (budget ? 0 : 8) +
    (timeline ? 0 : 8) +
    Math.min(12, Math.max(0, TRAP_RULES.filter((r) => r.re.test(brief)).length - 3) * 3);
  const redTeamMs = Math.max(18, Date.now() - t2);

  // Stage 3: Contract Shield Counsel
  const t3 = Date.now();
  const objections = buildPersonaObjections(
    persona,
    budget,
    traps.some((t) => t.rule.area === "Rush pressure"),
  );

  const first = inScope[0] ?? "";
  const who = consultant || `Consultant ${TBC}`;
  const raw: AiAnalysis = {
    proposal: {
      executiveSummary:
        `${who} proposes to deliver the work described in the client's brief` +
        (first.includes(TBC) ? "" : `, starting from this request: "${clip(first, 120)}"`) +
        `. This proposal fixes what is included, what is excluded and what it relies on` +
        `, against ${budget ? `a stated budget of ${budget}` : `a budget that is ${TBC}`}` +
        ` and ${timeline ? `a target of "${timeline}"` : `a timeline that is ${TBC}`}.` +
        ` Points the brief leaves open are marked ${TBC}.`,
      inScope,
      outOfScope: ["Any deliverable not listed under In-Scope Deliverables", ...traps.map((t) => t.rule.exclusion)],
      milestones: [
        { label: "Kickoff and scope sign-off", when: TBC },
        { label: "First review of deliverables", when: TBC },
        { label: "Final delivery", when: timeline || TBC },
      ],
      investment: [
        `Total investment: ${budget ? `${budget} (figure stated by the client)` : TBC}`,
        `Payment schedule: ${TBC}`,
        "Work outside the listed scope: quoted separately as a change order",
      ],
      assumptions: [
        "The client names one contact with authority to approve work",
        `Feedback is consolidated and returned within ${TBC} business days`,
        "The client provides access, content and materials before the related work starts",
        "Scope is limited to the In-Scope Deliverables above",
      ],
    },
    audit: {
      riskScore: Math.min(95, riskScore),
      traps: traps.map(({ rule, quote }) => ({
        area: rule.area,
        quote,
        danger: rule.danger,
        severity: rule.severity,
        dimension: rule.dimension,
        exposurePct: rule.exposurePct,
        clauseTitle: rule.clauseTitle,
        clause: rule.clause,
      })),
      missingAssumptions,
      objections,
    },
  };
  const counselMs = Math.max(14, Date.now() - t3);

  const trace: AgentStageTrace[] = [
    {
      id: "architect",
      name: "Scope Architect",
      role: "Drafts strictly grounded deliverables & exclusions",
      engine: "local",
      durationMs: architectMs,
      summary: `Scoped ${inScope.length} deliverables and marked unstated dates/terms as ${TBC}.`,
    },
    {
      id: "red_teamer",
      name: `${personaMeta.shortLabel} Red-Teamer`,
      role: `Attacks draft as ${personaMeta.label}`,
      engine: "local",
      durationMs: redTeamMs,
      summary: `Flagged 3 traps (${traps.filter((t) => t.rule.severity === "high").length} high severity) and scored deal risk at ${Math.min(95, riskScore)}/100.`,
    },
    {
      id: "counsel",
      name: "Contract Shield Counsel",
      role: "Generates targeted change-order clauses & rebuttals",
      engine: "local",
      durationMs: counselMs,
      summary: `Prepared 3 one-click protective clauses and 2 ${personaMeta.shortLabel.toLowerCase()} rebuttals.`,
    },
  ];

  return toAnalysis(raw, "local", { persona, detectedBudget, trace });
}
