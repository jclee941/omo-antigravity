# Planning conversation

Use chat or the host's available user prompt. The owner can choose a batch of independent decisions, take one question at a time, or critique two concrete examples. Before asking, inspect the code and resolve choices that follow from the stated user outcome. For an approval or authorization request, wait for an actual answer. Use preferences the user supplied about pacing only for presentation.

## Fork-reply classification

Classify every reply to an asked fork into exactly ONE state. Never infer difficulty from hedge words, filler, tone, or a missing option label - evaluate whether the fork became USABLE. Two tests:

- **Resolution**: given this reply plus existing constraints, could two materially different implementations both comply? No -> resolved.
- **Information gain**: did the reply eliminate an option, add a relevant constraint, challenge the framing, or ask a consequence needed to decide? Yes -> progress.

| State | Meaning | Action |
|---|---|---|
| RESOLVED | one implementable outcome: exact label, semantic equivalent, a new outcome rejecting the offered framing, a constraint leaving one option, or explicit delegation | record the semantic decision; continue |
| RESOLVED_BUT_UNINFORMED | names an outcome but marks it arbitrary, admits not understanding the options, or reveals a misconception about its consequence | correct the misconception in one line; defaultable fork -> adopt the recommendation with a visible veto; owner-decision -> one informed yes/no |
| UNRESOLVED_PROGRESS | still open, but the reply added decision-relevant information | use it, answer any question it raised, re-render THIS fork only |
| UNRESOLVED_BLOCKED | still open, nothing decision-relevant added | re-render THIS fork as 2-3 concrete outcomes, recommendation first, one material consequence each |

One reply may resolve several forks, correct facts, and add scope all at once - parse all of it: distribute answers to their forks, fold new scope into the draft, treat a factual challenge as UNRESOLVED_PROGRESS on the challenged claim.

After two UNRESOLVED_BLOCKED on distinct forks, offer the renderer menu once (continue as-is / defaults for the rest / examples-first). A session-wide renderer switch happens ONLY on an explicit user choice or request - never from counters, streaks, or hedge frequency.

## Override gates

"질문 그만", "니가 정해", "알아서", "stop asking", "you decide" and kin become instructions only after three gates, in order:

1. **Speech act** - a direct affirmative instruction from the user, now. Not negation ("알아서 하지 마"), quoted text, hypotheticals, or reported speech.
2. **Intent** - classify: delegate THIS fork / delegate the REMAINDER / stop the interview / request a recommendation / fix the process (fewer, better questions). Only the two delegations transfer decision ownership.
3. **Scope** - take the narrowest supported reading. A bare "알아서" answering one fork delegates that fork only; session-wide requires explicit breadth ("나머지는", "전부", "from now on"). Preserve stated exceptions exactly.

Actions: delegate-this-fork -> recommended default + ledger, renderer unchanged. Delegate-remainder -> defaults-ledger mode for the remaining defaultable forks; acknowledge the exact scope. Stop-interview -> stop incremental questions, adopt defaults, and consolidate ALL surviving owner-decisions into ONE final authorization block (recommended choice + material consequence each); "go" authorizes only when it follows that block. Recommendation-request -> give it; adopt only if the wording also delegated. Process-fix -> improve the questions; ownership unchanged.

**INVARIANT: no override phrase silently authorizes an irreversible, destructive, or spend decision.** When questions were stopped, those decisions arrive as the final authorization block - never as adopted defaults.
