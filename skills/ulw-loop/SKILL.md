---
name: ulw-loop
description: Run a resumable goal loop with explicit success criteria, task checkpoints, a persistent evidence ledger, and real-surface QA.
---

# Checkpointed goal execution

Use the Senpi phase contract: register goals, mirror atomic tasks, execute the dependency-ordered phase, prove its criteria, and define the next phase from the evidence. Read [the channel and final gate reference](references/verification.md) for the named native verification roles. Define the end state, constraints, evidence thresholds and stop condition using [the goal reference](references/define-goal.md). Turn those criteria into identifiable top-level checkboxes in `.omo/plans/<slug>.md`. Each row needs an observable acceptance condition and a named evidence surface. For a small task a heading and a few numbered checkboxes are sufficient. Reuse an appropriate existing plan.

Resolve the absolute path of `../ulw-execute/scripts/workflow.mjs` relative to this skill. Run it with Node from the target project root. Use `resume` before registration, then `start <run-id> <plan-slug>` for new work. Each response is JSON except `plan`, which emits the current Markdown. Project state is shared across fresh Antigravity sessions. A run ID names one objective.

Follow the [execution skill](../ulw-execute/SKILL.md) for `begin`, worker coordination, independent review, `done`, `block`, `retry` and `finish`. Work until the measurable stop condition holds or progress requires a missing decision or capability. Record the actual observed result and evidence for each criterion. For code changes, mention the revision or exact tested diff so changed code can be rechecked. A test pass supports the user-surface check. If two repair attempts produce the same failure without new evidence, inspect that failure and record the blocker before moving to an independent item.

After interruption, query `status <run-id>`, read its plan and receipts and continue at the first eligible unfinished item. Reconfirm any in-progress side effect before retrying it. `finish` enforces a closed checklist. This workflow persists locally and runs while an Antigravity session is processing the task. It does not start a background scheduler.
