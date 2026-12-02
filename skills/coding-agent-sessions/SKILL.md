---
name: coding-agent-sessions
description: "List, search and reconstruct local Antigravity and other coding-agent sessions from their catalogs and transcripts."
---

# Coding agent sessions

Use the terminal and Bun 1.4+ with the bundled CLI. In the examples, replace `<skill-dir>` with the absolute directory of this loaded SKILL.md. Send each command with the resolved path directly as a single terminal invocation. A shell assignment or chained command changes how Antigravity matches command permissions. Prefer one named product, project, time range and small result limit. Use `--source` to scan only the selected agent’s stores. Without it the CLI scans all supported sources before applying `--since` and `--limit` to the results.

```sh
bun "<skill-dir>/scripts/cli.ts" sessions list --source agy --since 7d --limit 10
bun "<skill-dir>/scripts/cli.ts" sessions search --help
bun "<skill-dir>/scripts/cli.ts" transcript read --path "/absolute/path/from/the/session/row" --max-bytes 8192
```

Search the user's phrase and a distinctive artifact or error spelling. Open a bounded transcript slice from a matching row and follow the returned offsets where necessary. Check the workspace, timestamps, role, and any parent or child relation before assigning an action to a session. Source rows can exist with only catalog metadata. Report that distinction when no transcript is available. Quote only details relevant to the request.

The `--root` option adds a specified store to default discovery. To isolate a copied store from the current account, use a separate temporary user profile. See [Antigravity's catalog and transcript format](references/agy.md), [other supported sources](references/all-platforms.md) and [harness thread links](references/omo-harness.md). For source-specific recovery, use the notes for [Codex](references/codex.md), [Claude](references/claude.md), [OpenCode](references/opencode.md) or [Senpi](references/senpi.md). A local Bun program can also import `connect()` from `scripts/sdk.ts`. The package contains the optional MCP command. The default Antigravity path uses the CLI.

Adapted for Antigravity from the OmO shared coding-agent-sessions skill.
