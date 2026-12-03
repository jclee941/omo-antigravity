---
name: lsp-setup
description: "Identify the project's language servers, configure OmO's Antigravity LSP integration and verify file diagnostics with a real server."
---

# LSP setup

Run the scan from the target project. In the examples, replace `<skill-dir>` with the absolute directory of this loaded SKILL.md. Send each command with the resolved path directly as a single terminal invocation. A shell assignment or chained command changes how Antigravity matches command permissions.

```sh
bun "<skill-dir>/scripts/detect-lsp.ts" . --json
```

The scan lists each detected language's primary server, executable and project configuration. Read its `references/<language>/README.md` for installation and project setup, such as [Python interpreters](references/python/README.md), [TypeScript projects](references/typescript/README.md), [C/C++ compile commands](references/c-cpp/README.md), [Go modules](references/go/README.md) or [Rust toolchains](references/rust/README.md). An installed alternative server can still be usable when the primary is missing. When the user requests installation, use the project toolchain and verify the executable is visible to Antigravity.

## Configure

The bundled daemon chooses a server by file extension. Use a project file `.omo/lsp-client.json` (with `.codex/lsp-client.json` fallback when it stays inside the workspace) to change a built-in server's priority, extensions, initialization options or disabled state. The user-level path is `~/.gemini/config/lsp-client.json` (falling back to `~/.omo/lsp-client.json` and `~/.codex/lsp-client.json`) for a custom command, its environment or an extension without a built-in server. Preserve existing entries. A project entry with the same ID takes precedence over the user entry.

```json
{"lsp":{"pyright":{"priority":100}}}
```

## Verify

Open the session's installed LSP MCP tools and call diagnostics with the absolute `filePath` of an existing source file. If the session cannot expose the tool, the terminal verifier calls the same packaged daemon client (Node 20+). Run it from the target project:

```sh
node "<skill-dir>/scripts/verify-lsp.mjs" path/to/file.py
```

A successful roundtrip prints the diagnostic count and messages. Missing dependencies, unsupported files and daemon failures return a nonzero status. For a clean result, a small temporary file with a known type error can confirm the server analyzes the intended language and environment. Remove only that fixture. The verifier checks a server roundtrip; the project's test or compile command checks the build.

Adapted for Antigravity from the OmO shared LSP setup skill. It ships the upstream language table and setup references. Its verifier resolves the daemon from the installed plugin.
