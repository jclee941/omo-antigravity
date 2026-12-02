---
name: refactor
description: Refactor, extract, simplify or modernize project code in behavior-preserving steps informed by callers and baseline checks.
---

# Refactor

Confirm the target, preserved contract, and intended structural improvement. For a broad request, inspect the code before asking about a choice whose answer materially changes behavior. Read applicable repository instructions.

1. Map public entry points, importers, runtime registrations, serialized state and error paths. Ask `explore` for independent dependency or convention tracing. Use definitions, references and diagnostics from an installed language service when available. Preview AST-based changes with the installed structural-search tool when a pattern repeats.
2. Sketch the dependency graph, affected files, behavioral boundaries and rollback points. Identify external consumers and old inputs. Compare the requested design against nearby project patterns.
3. Establish the pre-change behavior through the real public seam. Run focused tests, types and applicable build commands. Record existing failures. Add characterization coverage for a concrete uncovered regression when necessary.
4. Sequence small, independently verifiable edits. Migrate consumers before removing an interface. Assign disjoint paths to named `omo-worker` subagents when that speeds up a substantial change. Keep shared contracts with one owner, and integrate dependent steps in order.
5. Run the local check after each step. If a regression appears, isolate it to the latest edit and repair that edit while preserving unrelated working-tree changes. Re-run affected callers, lint, types, build and the user-visible path for the finished change. Ask `omo-native-code-reviewer` about concrete compatibility risks and report the actual verification outcomes. Commit or publish within the requested delivery scope.
