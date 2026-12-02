---
name: ast-grep
description: "Find source code by syntax, preview structural rewrites, and apply reviewed ast-grep patterns or YAML rules."
---

# ast-grep

Use structural matching when the question depends on what code parses as. Use a plain text search for filenames, strings or comments. Antigravity can run the bundled Python helper from its terminal. In the examples, replace `<skill-dir>` with the absolute directory of this loaded SKILL.md. Send each command with the resolved path directly as a single terminal invocation. A shell assignment or chained command changes how Antigravity matches command permissions. Run from the target repository so ignore files, language configuration and relative input paths resolve there.

```sh
python3 "<skill-dir>/scripts/ast_grep_helper.py" doctor
python3 "<skill-dir>/scripts/ast_grep_helper.py" search 'console.log($ARG)' src --lang ts
python3 "<skill-dir>/scripts/ast_grep_helper.py" replace 'console.log($ARG)' 'logger.info($ARG)' src --lang ts
```

Inspect the preview, including the filenames and the expressions captured. For a requested edit, rerun that exact replacement with `--apply`, inspect the diff and exercise a changed caller. The helper collects matches and writes files in separate passes. A JSON preview alone never applies a change. A zero-match result calls for checking the language, ignore rules, paths and actual parse shape.

The helper needs Python 3 and an ast-grep binary for search or rewrite. Its `validate` subcommand checks common pattern mistakes offline. If the helper cannot run and ast-grep is installed, use `ast-grep run -l ts -p 'console.log($ARG)' src`. Verify `sg --version` says ast-grep before using the shorter name. See [installation](references/install.md) for platform choices and [patterns](references/patterns.md) for captures and variadic arguments. Read [YAML rules](references/yaml-rules.md) for nested or relational matches, [recipes](references/recipes.md) for examples, [project configuration](references/sgconfig.md) for rule discovery and [pitfalls](references/pitfalls.md) for unexpected matches. [CLI reference](references/cli.md)

Adapted for Antigravity from the OmO shared skill. The bundled helper and reference material retain their [upstream license](LICENSE) and [source record](SOURCE).

Antigravity's default registration uses the helper or the binary. The upstream host's deferred AST MCP names are not registered by this skill.
