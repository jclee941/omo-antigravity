---
name: report-bug
description: "Reproduce a plugin, host, or upstream OmO defect, identify its owner, and prepare or file an evidence-backed bug report."
---

# Report a bug

Modified from LazyCodex's report-bug workflow. Record the affected host, plugin or upstream version, symptom, shortest reproducible input and expected result. Use `/omo:doctor` for an installation issue and `/omo:debugging` for runtime behavior. Reproduce with a small fixture. Preserve the exact failed command, status and relevant sanitized output. Compare with a working control and distinguish confirmed cause from a hypothesis.

| Observed reproduction | Owner and routing |
| --- | --- |
| Failure follows this port's manifest, agent, rule, hook, helper, or installer. The equivalent upstream behavior works. | File against this port's source repository, `jclee941/omo-antigravity`. Include the failing native entry point. |
| The original OmO shared skill or component at a named revision reproduces independently. | Report the original reproducer to `code-yeongyu/oh-my-openagent`. Link the port symptom as secondary evidence. |
| Minimal plain Antigravity session reproduces with this plugin absent. | Open the host's `/feedback` panel. Include the CLI version and minimal clean-profile reproduction. |
| The original LazyCodex distribution reproduces on Codex. | Use its upstream reporting instructions for the distribution mirror `code-yeongyu/lazycodex`. A source fix lands in the owning `oh-my-openagent` tree. |
| Plain Codex CLI independently reproduces with LazyCodex absent. | Report in `openai/codex` through its current issue workflow. |

Check existing issues using the symptom or failing symbol and inspect the target's current issue template. Keep uncertain ownership explicit. The report should include a searchable title, environment and revision, numbered reproduction steps, expected and observed result, supporting evidence, suspected mechanism and confidence, and a regression check. Exclude credentials, private project data and unrelated transcript entries.

When the user requests filing, use `/omo:github` for the selected repository or the host's supported feedback flow, then read back the resulting identifier and URL. For a draft request, return the ready-to-file body. If filing requires unavailable access, provide the same body and name the blocking operation.

[Antigravity CLI commands](https://antigravity.google/docs/cli/reference) · [Original workflow](https://github.com/code-yeongyu/oh-my-openagent/tree/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-codex/plugin/components/lcx/skills/lcx-report-bug) · [License](../../licenses/oh-my-openagent.md)
