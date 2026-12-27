import { getPersonaMeta, type Analysis, type BuyerPersona, type Trap } from "./types";

export interface SparHistoryItem {
  role: "buyer" | "consultant";
  text: string;
}

export interface SparTurn {
  source: "ai" | "local";
  reply: string;
  exploitedTrapId: string | null;
  exploitedGap: string | null;
  coachingHint: string;
  suggestedCounter: string;
}

export interface SparInput {
  brief: string;
  persona: BuyerPersona;
  proposalSummary: string;
  activeClauses: { id: string; area: string; clauseTitle: string }[];
  exposedTraps: { id: string; area: string; quote: string; clauseTitle: string }[];
  history: SparHistoryItem[];
  userMessage: string;
}

/** Deterministic offline sparring engine with full parity to the AI buyer simulator. */
export function buildLocalSparTurn(input: SparInput, analysis: Analysis): SparTurn {
  const personaMeta = getPersonaMeta(input.persona);
  const turnNumber = input.history.filter((m) => m.role === "buyer").length + 1;
  const exposed = input.exposedTraps;
  const firstExposed = exposed[0];

  // Turn 1: Attack the most obvious unshielded trap if any exists, otherwise push on persona's top objection
  if (turnNumber === 1) {
    if (firstExposed) {
      return {
        source: "local",
        reply: `I read your proposal carefully. Notice you left out "${firstExposed.clauseTitle}" — so based on our brief ("${firstExposed.quote.slice(0, 95)}"), I'm assuming that's all covered under the fixed fee, right?`,
        exploitedTrapId: firstExposed.id,
        exploitedGap: `${firstExposed.area} (unshielded)`,
        coachingHint: `The ${personaMeta.shortLabel} spotted that "${firstExposed.clauseTitle}" is switched OFF. Arm that clause or state the exact boundary now.`,
        suggestedCounter: `Good catch — to keep the budget predictable, "${firstExposed.area}" is handled under a written change order rather than bundled into the base fee. I'll add the ${firstExposed.clauseTitle} clause explicitly.`,
      };
    }

    const topObj = analysis.audit.objections[0];
    return {
      source: "local",
      reply: `Your clauses are unusually tight (${input.activeClauses.map((c) => c.clauseTitle).join(", ")}). Fair enough — ${topObj ? topObj.objection : "can you shave 15% off the fee if we sign by Friday?"}`,
      exploitedTrapId: null,
      exploitedGap: null,
      coachingHint: "All 3 traps are shielded! The buyer has pivoted to price/commercial leverage — hold your rate and offer scope trade-offs instead of discounts.",
      suggestedCounter:
        topObj?.rebuttal ??
        "The fee maps directly to the In-Scope deliverables. If we need a lower number, I'd be glad to move one deliverable to Phase 2 rather than discounting the same scope.",
    };
  }

  // Turn 2: Escalate onto the second exposed trap or test commitment / payment terms
  const secondExposed = exposed[1] ?? firstExposed;
  const userMentionedChangeOrder = /change order|phase 2|scope|separate|extra|written/i.test(input.userMessage);

  if (turnNumber === 2) {
    if (secondExposed && !userMentionedChangeOrder) {
      return {
        source: "local",
        reply: `That sounds a bit vague — and what about "${secondExposed.area}"? Another agency told us they'd just fold those small extras in as a partnership gesture.`,
        exploitedTrapId: secondExposed.id,
        exploitedGap: `${secondExposed.area} (still open)`,
        coachingHint:
          "Classic 'competitor gives it free' anchor. Reframe free extras as hidden delays or surprise invoices later.",
        suggestedCounter:
          "Agencies that fold undefined extras into a fixed fee usually make it back through delays or surprise overages later. Locking boundaries up front protects your launch date and budget.",
      };
    }

    const secondObj = analysis.audit.objections[1] ?? analysis.audit.objections[0];
    return {
      source: "local",
      reply: `Okay, I hear you on scope boundaries. One more thing before we circulate this internally: ${secondObj ? secondObj.objection : "we'll need Net 60 payment after final launch with no upfront deposit."}`,
      exploitedTrapId: null,
      exploitedGap: null,
      coachingHint: "Stay calm and tie payment/approvals to mutual risk reduction — never apologize for clear terms.",
      suggestedCounter:
        secondObj?.rebuttal ??
        "Milestone billing keeps risk balanced on both sides — you review and approve each deliverable before the next payment unlocks.",
    };
  }

  // Turn 3 (Final): Wrap-up verdict based on how well shielded the deal is
  if (exposed.length > 0) {
    const trap = exposed[0]!;
    return {
      source: "local",
      reply: `Alright, we can work with most of this — though without "${trap.clauseTitle}" in writing, our team will still expect flexibility there once we're mid-project.`,
      exploitedTrapId: trap.id,
      exploitedGap: `${trap.area} remains unshielded`,
      coachingHint: `Verbal alignment disappears after kickoff. Switch on "${trap.clauseTitle}" before exporting your proposal.`,
      suggestedCounter: `Let's put "${trap.clauseTitle}" directly in the written proposal now so both teams have one clear reference point from kickoff.`,
    };
  }

  return {
    source: "local",
    reply: `Fair point — you held your ground without being combative, and the written terms leave zero ambiguity. Send over the finalized proposal and we'll route it for sign-off.`,
    exploitedTrapId: null,
    exploitedGap: null,
    coachingHint: "Strong finish: all 3 traps shielded and buyer objections handled cleanly. Your proposal is ready to export.",
    suggestedCounter: "Sending the clean One-Pager and .docx now — excited to kick off as soon as you sign.",
  };
}

export function buildSparInput(
  brief: string,
  analysis: Analysis,
  activeIds: string[],
  history: SparHistoryItem[],
  userMessage: string,
): SparInput {
  const activeClauses: SparInput["activeClauses"] = [];
  const exposedTraps: SparInput["exposedTraps"] = [];

  for (const trap of analysis.audit.traps) {
    if (activeIds.includes(trap.id)) {
      activeClauses.push({ id: trap.id, area: trap.area, clauseTitle: trap.clauseTitle });
    } else {
      exposedTraps.push({ id: trap.id, area: trap.area, quote: trap.quote, clauseTitle: trap.clauseTitle });
    }
  }

  return {
    brief,
    persona: analysis.persona,
    proposalSummary: analysis.proposal.executiveSummary,
    activeClauses,
    exposedTraps,
    history,
    userMessage,
  };
}

export function findTrapById(traps: Trap[], id: string | null): Trap | undefined {
  if (!id) return undefined;
  return traps.find((t) => t.id === id);
}
