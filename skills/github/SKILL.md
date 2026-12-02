---
name: github
description: "Inspect and manage GitHub repositories, issues, pull requests, reviews and Actions checks using the bundled GitHub CLI written in Bun."
---

# GitHub

Run the bundled Bun CLI in the Antigravity terminal. In the examples, replace `<skill-dir>` with the absolute directory of this loaded SKILL.md. Send each command with the resolved path directly as a single terminal invocation. A shell assignment or chained command changes how Antigravity matches command permissions. Bun 1.4+ is required. The CLI uses github.com. Its existing GitHub login can come from `GH_TOKEN`, `GITHUB_TOKEN` or a locally authenticated GitHub CLI. Keep credentials inside that process.

```sh
bun "<skill-dir>/scripts/cli.ts" --help
bun "<skill-dir>/scripts/cli.ts" pr view --help
bun "<skill-dir>/scripts/cli.ts" pr view --repo owner/name --number 123
bun "<skill-dir>/scripts/cli.ts" pr checks --repo owner/name --number 123
```

Select the operation with help at each level. Pass the explicit owner and repository. List results include `items` and `truncated`. Pass `--pick` to restrict output fields. Multiline text fields support `--body-file`. The SDK in `scripts/sdk.ts` exposes the same operations for a local Bun program.

For a failing check, read its Actions run and failed step. For a requested wait, run `pr wait --repo owner/name --number 123 --head-sha SHA` in the terminal and observe its result through the host command status. A changed head, no checks, timeout and failure are distinct outcomes. The wait exits 0 on pass and 8 on timeout. Verify review state, checks and head SHA before an authorized merge, then pass `--match-head-sha SHA` to `pr merge`. Read the merged state and merge SHA back. Confirm the target state after an ambiguous write error before retrying.

Use [workflows](references/workflows.md) for workflow and run operations, [waiting](references/waiting.md) for CI, [branch rules](references/branch-rules.md) for protection/rulesets, [attachments](references/evidence-attachments.md) for requested evidence uploads, and [repository setup](references/repo-setup.md) for repository administration. Carry out only requested mutations. Git commits, worktrees and pushes use the git skill.

Adapted for Antigravity from the OmO shared GitHub skill. The CLI includes its vendored operation schemas and transport. Its optional MCP command can be configured separately. The default plugin path uses the CLI and Antigravity's terminal for waits.
