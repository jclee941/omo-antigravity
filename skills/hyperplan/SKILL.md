---
name: hyperplan
description: "Run OmO's five-perspective adversarial planning process with native Antigravity subagents, three critique rounds, a surviving-insights bundle and a separate planner handoff."
---

# Hyperplan

Say `HYPERPLAN MODE ENABLED!` once and restate the user's planning request in one sentence. The current top-level session owns coordination. Use Antigravity's native subagent invocation, follow-up and wait tools actually available in the session. When the host limits simultaneous children, schedule the participants in batches and preserve every perspective. Report unavailable roles or a missing independent planner explicitly.

The [canonical Senpi workflow](references/senpi-workflow.md) contains the full five participant prompts, three round packets, insight bundle schema and planner handoff. Read the participant prompts before dispatch. Apply the text of the assigned role and round to each agy child. The Senpi team and task function names in that source belong to its original runtime. In agy, deliver a round through the host's child prompt or a follow-up to its actual conversation ID, and collect its response. Keep the lead as the sole broker. A replacement child receives its role, its previous findings and the current packet.

1. **Form the panel.** Assign the pragmatist skeptic to minimum viable scope, integration validator to interactions and regressions, researcher to verifiable evidence, architect to structure and long-term constraints, and creative challenger to alternative framings. Use available read-only Antigravity roles such as `omo-reviewer`, `omo-explorer`, `omo-librarian` and `omo-metis` with the five distinct briefs. Record which child handled each perspective.
2. **Independent findings.** Give everyone the original request and their role. Collect 3–7 numbered, specific findings per person before sharing any response. Preserve author and finding number.
3. **Cross-critique.** Send the complete findings bundle to each participant. Ask for attacks on the other members' findings, including the reasoning and a citation or falsifying example where appropriate. A reasoned `STANDS` is allowed. Collect all replies.
4. **Defense.** Group attacks by finding. Send each author the attacks on their own findings. Record `DEFEND`, `REFINE` or `CONCEDE`, together with the supporting evidence. Identify any missing response.
5. **Distill.** Retain uncontested, successfully defended and strengthened findings. Carry open disagreements into the questions section. Use the source's four categories of hard constraints, decisions, risks with mitigations and open questions. Retain attribution and surviving/discarded counts.
6. **Hand off.** Dispatch the full insight bundle to a separate `omo-planner`. The installed planner has read-only tools and does not inherit customizations. Read the [ulw-plan conventions](../ulw-plan/SKILL.md) as lead and include the relevant plan format, evidence paths and decision gates in the planner's actual prompt. Require complete Markdown with sequencing, ownership, dependencies and observable acceptance checks. Collect and inspect the planner's authored result, then save it at the agreed project path. Resolve any genuine user decision before coding or publication.
7. **Close.** Deliver the planner's actual artifact with unresolved decisions and the panel's coverage. Finish or dismiss completed temporary children when the host supports that action. Planning ends with the plan.

Adapted for Antigravity from OmO Senpi's `hyperplan` skill. This workflow uses independent host subagents. Senpi's named team mailbox, model categories and injected notification semantics are specific to Senpi.

[Canonical Senpi source](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-senpi/skills/hyperplan/SKILL.md) · [Upstream license](../../licenses/oh-my-openagent.md)
