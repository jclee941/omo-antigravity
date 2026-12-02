---
name: rules
description: Inspect which project instructions apply in an Antigravity OmO session, or author scoped project rules.
---

# Project rules

Inspect the project root, CONTEXT.md, and .omo/rules. The bundled OmO rules engine also reads `.cursor/rules`, `.claude/rules`, `.github/instructions` and `.github/copilot-instructions.md`. A rule with `alwaysApply: true` is eligible at session start. A rule with YAML `globs: ["**/*.ts"]`, Claude `paths` or GitHub `applyTo` applies to matching paths. The plugin hook delivers what the host and the engine leave out: a rule file without frontmatter in .omo/rules or .claude/rules and a root `.cursorrules` at session start, a root `CLAUDE.md` when the project has no AGENTS.md or GEMINI.md, and an AGENTS.md below the root when a file under its directory is read or edited. Read the selected source, explain the matching path or glob, and distinguish the host's native AGENTS.md instructions from injected project rules.

When asked to add a rule, use the narrowest glob that covers the requested files, preserve existing user rules, and ask the lead to exercise both a matching and a nonmatching file in a fresh session. On reads and successful edits the plugin queues newly matched rules for the next model invocation. Project instructions do not grant permission to run tools.
