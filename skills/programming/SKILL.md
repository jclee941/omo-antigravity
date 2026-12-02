---
name: programming
description: "Implement and review Python, Rust, TypeScript, JavaScript and Go changes using OmO's language guides, checkers and behavioral test criteria."
---

# Programming

Trace the requested behavior from its entry point to its owner, including callers that already depend on it. Inspect repository conventions and the affected tests. Select the relevant upstream language material for the job:

| Work | Reference |
| --- | --- |
| Python | [Python guide](references/python/README.md) |
| Rust | [Rust guide](references/rust/README.md) and [unsafe invariants](references/rust-ub/ub-taxonomy.md) for unsafe code |
| TypeScript or JavaScript | [TypeScript guide](references/typescript/README.md) |
| Go | [Go guide](references/go/README.md) |
| Changing tests | [Test authoring](references/testing/README.md) and [weak test patterns](references/testing/junk-classes.md) |
| Module structure or logging | [Code smells](references/code-smells.md) and [logging](references/logging.md) |

Use the repository's configured toolchain and style. The language guides also describe OmO's defaults for new projects. Parse untrusted input at its boundary, model success and failure explicitly, keep related decisions with one owner, and release resources on every exit. For an existing bug, run the smallest reproducer through the public entry point, fix the relevant owner, and rerun it. A regression test should fail when the behavior it protects breaks.

Run checks from the target repository. In the examples, replace `<skill-dir>` with the absolute directory of this loaded SKILL.md. Send each command with the resolved path directly as a single terminal invocation. A shell assignment or chained command changes how Antigravity matches command permissions. The bundled policy checkers supplement the project's own compile, lint and behavioral tests. Inspect findings in context.

```sh
python3 "<skill-dir>/scripts/python/check-no-excuse-rules.py" path/to/file.py
bun "<skill-dir>/scripts/typescript/check-no-excuse-rules.ts" path/to/file.ts
bash "<skill-dir>/scripts/rust/check-no-excuse-rules.sh" path/to/file.rs
bash "<skill-dir>/scripts/go/check-no-excuse-rules.sh" path/to/file.go
bun "<skill-dir>/scripts/typescript/check-test-junk.ts" path/to/test
```

The TypeScript checker resolves the TypeScript 7 API from the caller's project. If its version differs, run that project's configured type checker. Use the language scaffolders in `scripts/<language>/` only for a requested new project. Confirm the requested behavior using an observable result and report any dependency that limited verification.

Adapted for Antigravity from the OmO shared programming skill. Its language references, templates and checkers accompany the entry point.
