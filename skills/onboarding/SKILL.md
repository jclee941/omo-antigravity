---
name: onboarding
description: "Guide a new OmO user through the installed Antigravity workflow, optional migration, session analysis, evidenced savings estimates, and project initialization."
---

# Onboarding

Modified from Senpi's six-lane first-session tour. Follow the user's language and requested depth. When a concrete coding task brought them here, answer it first. An explicit tour request starts the tour immediately.

1. **Tour.** Run `/omo:doctor` and read the installed capabilities through `/omo:give-me-tips`. Introduce a small set relevant to the project. Demonstrate one real path, such as starting `agy --agent omo-lead`, asking `omo-explorer` to locate a config setting, and using `omo-reviewer` on the resulting change. Report the installed versions and actual observations.
2. **Migration.** If requested, inventory only the named source settings, skills, project instructions and MCP integrations. List names and scope, keep credentials in their host, and distinguish candidates from imports already applied. Check `agy plugin import --help` and `agy mcp --help` for the installed host. Present the specific mapping and preserve existing entries. Apply the selected import only with the user's authorization, then inspect the resulting inventory.
3. **Session archaeology.** With consent, use `/omo:coding-agent-sessions` with a specific source, workspace, days and result limit. Summarize observed repeated actions, corrections and project needs. Identify unavailable transcripts, counts and the evidence supporting each inference. If declined, continue without scanning.
4. **Value.** Tie features to observed work. For selected Senpi-format logs with disjoint input/cache fields and a dated model pricing catalog, run `node "$skill/scripts/cache-estimate.mjs" prices.json session.jsonl ...`. The source format and accounting assumptions are in the [estimate reference](references/estimate.md). Use agy history for workflow examples when equivalent usage or pricing evidence is missing. Report coverage, missed records and monetary estimates separately from billed costs.
5. **Preferences.** Show candidate preferences in a numbered list. Persist only items and destinations the user selects. A supported host memory tool may be used when available and authorized. Project-specific conventions can go into approved project instructions. Keep unselected history in the conversation.
6. **Project setup.** Inspect the repository's current guidance. Offer `/omo:init-deep` for a project whose conventions warrant it. Run it when requested, then show which paths carry the guidance and how to start the next real task.

The tour reads agy's live registrations. Senpi's automatic setup scan, credential import, background history digest and memory RPCs are specific to its runtime. [Senpi source](https://github.com/code-yeongyu/oh-my-openagent/tree/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-senpi/skills/onboarding) · [License](../../licenses/oh-my-openagent.md)
