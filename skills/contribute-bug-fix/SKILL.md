---
name: contribute-bug-fix
description: "Carry a reproducible defect through an owner-specific source fix, regression verification, and an authorized pull request."
---

# Contribute a bug fix

Modified from LazyCodex's source contribution workflow. Use the ownership table in [report-bug](../report-bug/SKILL.md). Collect the target revision, versions and smallest reproduction. Search existing issues and PRs for the failing symbol. Read the target repository's current contributor rules and base branch.

1. Start a focused branch from the correct base and preserve unrelated work. Reproduce the failure through the affected normal entry point, retaining the failing input, relevant output and status. If layer ownership is uncertain, isolate the plugin and repeat in the original host.
2. Fix the source that produces the behavior. For this plugin, edit the port in `jclee941/omo-antigravity`. For shared OmO behavior, edit the owning shared component in `code-yeongyu/oh-my-openagent`. For original LazyCodex behavior, its generated mirror points back to `packages/omo-codex/plugin/` in that source repository. Check its current contribution instructions for the base (the pinned workflow uses `dev`) and changelog fragment. For Codex core, validate in clean Codex against `openai/codex`. Host-only Antigravity bugs can be submitted through Antigravity's `/feedback` panel with a minimal reproducer when the source is unavailable.
3. Run the original reproducer at the fix, the nearest regression test and the target's required checks. For port packaging changes, run its smoke test, validate the installed artifact and exercise the changed behavior. Record what each run actually proves.
4. For an authorized PR, use `/omo:git` and `/omo:github` to push the focused branch and create the PR on the owning repository. Provide the symptom, failing reproduction, source cause, change, verification and outstanding limitations. Verify the PR URL and submitted head. Report CI or deployment separately when those outcomes are in scope.

[Antigravity CLI commands](https://antigravity.google/docs/cli/reference) · [Original workflow](https://github.com/code-yeongyu/oh-my-openagent/tree/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-codex/plugin/components/lcx/skills/lcx-contribute-bug-fix) · [License](../../licenses/oh-my-openagent.md)
