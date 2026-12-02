---
name: ulw-plan
description: Produce an explicitly requested decision-complete work plan and a resumable draft before implementation.
---

# Plan a change

Activate on an explicit request to plan. Read [the Senpi stance reference](references/stance-calibration.md) before an owner decision. Inspect project instructions, current implementation, callers, existing tests and delivery constraints. The planner owns the draft and plan, with no production edits. Ask `explore` to trace local facts or `librarian` to check relevant public primary sources. Resolve discoverable choices from evidence; record assumptions and ask only about consequential owner decisions that remain open.

From the target project root, call the script under this installed skill directory, substituting its actual absolute path for `$SKILL_DIR`:

```sh
node "$SKILL_DIR/scripts/scaffold-plan.mjs" <slug> --clear --draft-only --review-required
```

Use `--unclear` for an ambiguous objective. The draft lives at `.omo/drafts/<slug>.md`. Capture affected users, intended behavior, independent components, gaps, facts, decisions, scope and open questions. Re-read an existing draft after interruption. Show the approach and material defaults for approval before filling the execution plan, unless the user already authorized proceeding. More detail is in [the planning reference](references/planning.md).

After approval, run the same command without `--draft-only`. The default native review is one `plan-reviewer` per round on the complete plan. Omit `--review-required` if the user declined review or an execution bootstrap invoked planning without a selectable plan. In that bootstrap, skip both gated planning roles and disclose that exception. Fill the generated `.omo/plans/<slug>.md`, including executable acceptance criteria and evidence for every todo and final verification row. The generator is safe to rerun on its own artifacts. Write the human summary last. With review required and a saved plan, use `plan-consultant` for material gaps where needed. Send the complete saved revision to `plan-reviewer`, resolve criterion-backed blockers, and record each verdict in the draft. Stop on approval or a stalled round with its blocker. Provider-gated design lanes require verified upstream routing; the host tier cannot satisfy those gates. Report the plan path, any open decision and what was independently verified. An execution request uses `/omo:ulw-execute`.
