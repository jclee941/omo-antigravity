---
name: rules
description: Inspect which project instructions apply in an Antigravity OmO session, or author scoped project rules.
---

# Project rules

Inspect the project root, CONTEXT.md, and .omo/rules. The bundled OmO rules engine also recognizes supported Cursor, Claude and GitHub instruction formats. A rule with `alwaysApply: true` is eligible at session start. A rule with YAML `globs: ["**/*.ts"]` applies to matching paths. Read the selected source, explain the matching path or glob, and distinguish the host's native AGENTS.md instructions from injected project rules.

When asked to add a rule, use the narrowest glob that covers the requested files, preserve existing user rules, and ask the lead to exercise both a matching and a nonmatching file in a fresh session. On reads and successful edits the plugin queues newly matched rules for the next model invocation. Project instructions do not grant permission to run tools.
