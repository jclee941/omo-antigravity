---
name: ultrawork
description: Run the OmO native ultrawork workflow in Antigravity with repository discovery, a durable plan, independent delegation, manual verification and evidence.
---

# Ultrawork for Antigravity

This is the Antigravity adaptation of the [native OmO ultrawork directive](references/senpi-directive.md). The directive is the normative workflow. Read it when executing substantial work. Its [GPT variant](references/gpt.md) is also bundled for reference. Translate the host mechanics as follows.

1. Open with `ULTRAWORK MODE ENABLED!`. Identify the requested deliverable. For a bounded edit with a known target, the lead reads the relevant files, makes the change and checks the result directly. Finish there unless the user asked for a plan, a named delegate, or independent review. The `ulw` keyword alone does not request a team. For substantial changes, use the workflow below and cover the intended behavior, an edge case and an adjacent regression.
2. Track the current goal, tasks, progress, evidence, cleanup and blockers in the workspace. Use the installed ulw-plan and ulw-execute helpers for durable plans and receipts when appropriate. Only access or persist user memory within the permissions and scope of this session.
3. Investigate unfamiliar code before editing. Use the host's subagent tool with the upstream roles `explore` and `librarian`. Use `plan-consultant` and `plan-reviewer` for the planning workflow when its prerequisites are met. The lead owns the synthesis; workers own distinct files. Give each new agent enough context to work independently.
4. Implement through the normal entry point. Exercise it with the appropriate surface (terminal, browser, HTTP, device or data). Gather actual output and clean up test resources. When a capability or approval is missing, record the exact gap; choose a permitted verification path.
5. For the verification gate, use `omo-native-code-reviewer`, `omo-native-qa-executor` and `omo-native-gate-reviewer` according to the native workflow. Collect reports, resolve findings against the real workspace, repeat affected checks, then deliver the result, receipts and remaining limits. Honor the user's Git and publication scope.

Antigravity supplies model routing, tool approvals, task returns and the prompt interface. Where [the native directive](references/senpi-directive.md) cites upstream-only mechanics such as `omowright` (`browser/scripts/omowright.mjs`) or Boulder (`.omo/ulw-execute/ledger.jsonl`), use the installed `/omo:browser`, `/omo:visual-qa`, and `/omo:ulw-execute` (`.omo/runs/`) workflows instead. Senpi's private task manager, memory services, and exact multi-provider model selection are not available through the agy plugin API. Do not call Senpi tool names on this host or claim their effects from a successful agy turn.
