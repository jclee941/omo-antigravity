# OmO for Antigravity — contributor guide

Mapped on 2026-12-03 at `372efab` on `main`.

This repository packages OmO/Senpi workflows for Antigravity CLI (`agy`).
Antigravity loads the skill and agent Markdown, invokes the Node hooks, and starts the MCP servers.
There is no root package manager or application build. Work from the repository root in Bash for the commands below.

## Where to make a change

| Task | Start here | What it controls |
| --- | --- | --- |
| Plugin identity or version | [plugin.json](plugin.json) | Host manifest for the installed `omo` plugin |
| Skill catalog | [upstream.lock.json](upstream.lock.json) | Native skill source trees, seven native roles and the list of host skills |
| A skill's behavior | [skills/](skills/) | Open the named skill's `SKILL.md`; follow its links to local helpers and references |
| Lead or helper role | [agents/omo-lead.md](agents/omo-lead.md), [role map](docs/upstream-agents.md) | Agent frontmatter sets tool access, inheritance and model tier |
| A generated native role | [scripts/sync-agents.mjs](scripts/sync-agents.mjs) | The generator adapts upstream prompts and emits the seven profiles named in the lock |
| Keyword detection or edit feedback | [hooks.json](hooks.json), [hook guide](hooks/AGENTS.md) | Event registration, matchers and timeouts select the hook entrypoint |
| Upstream `omo.jsonc` or Boulder interop | [omo-config.mjs](runtime/omo-config.mjs), [boulder.mjs](skills/ulw-execute/scripts/boulder.mjs) | JSONC settings bridge (`keyword_detector`, skills, telemetry) and `.omo/boulder.json` import/sync |
| Language tools or MCP startup | [mcp_config.json](mcp_config.json), [runtime provenance](runtime/SOURCE.md) | Local LSP and Git Bash bundles, plus remote Context7 and grep.app services |
| Project-wide instructions shipped to users | [rules/AGENTS.md](rules/AGENTS.md) | Installed Antigravity workspace rule |
| User docs and translations | [README.md](README.md), [docs/](docs/) | English canonical docs and `ko`, `ja`, `zh-cn` translations (`README.<lang>.md`, `docs/<lang>/`) |
| Installation, drift or updates | [scripts guide](scripts/AGENTS.md) | Package staging, profile comparison and fast-forward updates |

## Code map

| Symbol | Source | Caller or boundary |
| --- | --- | --- |
| `adapt` | [sync-agents.mjs](scripts/sync-agents.mjs) | Called while generating a profile from a locked upstream agent definition |
| `buildHookOutput` | [ultrawork.mjs](hooks/ultrawork.mjs) | Reads a host invocation and constructs the skill injection |
| `classifyUltraworkInput` | [classify-input.mjs](runtime/senpi/classify-input.mjs) | The keyword hook supplies the host-specific mention filter |
| `loadOmoConfig` | [omo-config.mjs](runtime/omo-config.mjs) | Reads `~/.omo/omo.jsonc` and `<cwd>/.omo/omo.jsonc` for keyword and telemetry gates |
| `handle` | [lifecycle.mjs](hooks/lifecycle.mjs) | Dispatches the workspace hook event received on stdin |
| `contextFor` | [lsp-context.mjs](runtime/lsp-context.mjs) | Lifecycle diagnostics and `verify-lsp.mjs` use it to resolve LSP config and fallbacks |
| `readActiveBoulderWorks` | [boulder.mjs](skills/ulw-execute/scripts/boulder.mjs) | Surfaces unfinished upstream `.omo/boulder.json` works at `SessionStart` and in `workflow.mjs` |
| `differingFiles` | [doctor.mjs](skills/doctor/scripts/doctor.mjs) | Compares installed bytes and paths with the package payload |

## Package boundaries

- The installer copies `README.md`, `README.{ko,ja,zh-cn}.md`, `agents/`, `skills/`, `rules/`, `runtime/`, `docs/` (including localized subdirectories) and `licenses/` recursively. Files added there reach installed profiles.
- Every Markdown file directly under `agents/` is scanned as an agent definition. An `agents/AGENTS.md` contributor guide without role frontmatter fails strict validation.
- Keep repository-only instructions in this guide or the source-only guides linked above. Put an end-user rule under `rules/` only when it should affect plugin sessions.
- When changing user-facing docs (`README.md`, `docs/compatibility.md`, `docs/upstream-agents.md`), update their `ko`, `ja` and `zh-cn` counterparts together and verify relative links.
- For a native role change, update the generator and regenerate its output together. Local helper profiles, including `omo-lead`, are maintained directly.
- When refreshing a bundled executable, use the source and local adaptations recorded in [runtime/SOURCE.md](runtime/SOURCE.md). Preserve adjacent manifests and license notices.
- Keep skill entrypoints within the host loader limit documented in [compatibility.md](docs/compatibility.md). Put long instructions in a linked reference alongside the skill.

## Verification

The PR job [Plugin tests](.github/workflows/ci.yml) uses Node 24 and clangd. Its commands are:

```bash
node scripts/check-upstream.mjs
node --test hooks/*.test.mjs scripts/*.test.mjs skills/{doctor,ulw-execute,mass-ulw}/scripts/*.test.mjs
```

Run `bash scripts/smoke-test.sh` for changes to packaged paths, hooks or MCP startup.
It uses a temporary profile. For signed-in agent behavior use the live fixtures in the [scripts guide](scripts/AGENTS.md).
Use [docs/compatibility.md](docs/compatibility.md) to distinguish discovered components from paths exercised against a real host.

The [auto-merge workflow](.github/workflows/auto-merge.yml) requests `@codex review` on push or reopen and enables squash merge for ready, same-repository PRs to `main` authored by the owner once required checks — including [Codex review](.github/workflows/codex-review.yml) for the current head commit — pass. Keep work in draft while it needs further edits.
