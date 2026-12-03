# OmO for Antigravity CLI

**English** | [한국어](README.ko.md) | [日本語](README.ja.md) | [简体中文](README.zh-cn.md)

An independent community port of the official OmO/Senpi workflows to Antigravity CLI. The pinned upstream catalog defines 28 skills and seven named subagents. This package installs all those names plus seven host-integration skills and thirteen Antigravity helper profiles, for 35 skills and 20 agents total. It also registers project rules, lifecycle hooks and four MCP servers. Antigravity manages sign-in, models, subagents and permissions.

## Install

From this checkout, with Bash, Node.js 22 or later and the Antigravity CLI (tested on 1.5.21 and 1.5.22):

```sh
bash scripts/install.sh
agy plugin list --json
agy agents
```

The installer stages the distributable files, validates them, and installs them with the normal agy command. This works from a checkout that contains Git sockets or worktree metadata. Start a session in your project:

```sh
agy --agent omo-lead
```

The lead inherits your active model. To select **Orchestrator (Neon)** explicitly for this session, run `agy --agent omo-lead --model gemini-pro-orchestrator-neon`. On the tested account this completed a turn with that exact backend ID. The separate `gemini-4-neon-high` entry is labeled **Gemini 4 Neon (High)**. Run `agy models` to see which entries your account can use.

Type `/omo:` to find a skill in the host's slash-command picker. Select a candidate and press Tab to complete it. Use `/skills` for the installed catalog. This package uses the standard agy prompt UI.

### T3 Code

Select the **Antigravity** provider in the composer and choose the model there. T3 uses its own Antigravity instance profile. Its skill picker scans `config/plugins` in that profile, so the installed `omo` directory must also be visible there. On Linux, linking just that directory to the enabled local plugin keeps both installations in sync.

In an Antigravity conversation, type `$` to open the skill picker, select `omo:eval-integrity` or `omo:ultrawork`, and enter the task. If an existing session predates installation, use **Restart agent session** in the command palette before the next message. The built-in T3 provider exposes the model and permission mode. To select the custom primary `omo-lead` explicitly, use the terminal launch command above. [T3 composer guide](https://github.com/pingdotgg/t3code/blob/bc0f04da94f64b5e487c598761a43b4cf06b2ac9/docs/user/composer.md#commands-and-skills)

`/omo:coding-agent-sessions` automatically discovers both `~/.gemini/antigravity-cli/` and T3 Code Antigravity ACP stores under `~/.t3/userdata/providers/antigravity/*/antigravity-acp/`.

## Use it

- **Coding.** Enter `ulw: fix the failing configuration test, trace the loader, run the test and review the diff` (or `mass-ulw` / `mulw` for a dependency graph). The hook loads the ultrawork workflow while ignoring informational questions and negations in English and Korean, and honors `~/.omo/omo.jsonc` and `.omo/omo.jsonc` (`keyword_detector`, `disabled_skills`, `enabled_skills`, `[native]`). The lead can delegate discovery, implementation and review to different agents. Read-only agents list and search files through `run_command`. For headless runs, see [command permissions and sandboxing](docs/upstream-agents.md#command-permissions). Every delegated agent inherits project rules and hook feedback.
- **Navigation and diagnostics.** Enter `/omo:lsp Find the definition of the symbol used at this file and position`. After a native file edit (including multi-edit `Edits` checks via `comment-checker` as `MultiEdit`), the hook sends comment-checker and language-server findings to the next model call as system messages. The LSP MCP server holds its daemon for the whole session, reuses a shared POSIX `/tmp` fallback socket when `PLUGIN_DATA` paths are long, and reads `.omo/lsp-client.json` and `~/.gemini/config/lsp-client.json` (with upstream `.codex` and `~/.omo` fallbacks). The first edit per language still pays that server's start. Set `OMO_AGY_EDIT_DIAGNOSTICS=0` to turn off automatic checks. On-demand diagnostics and navigation remain available through the plugin's MCP server. A headless `-p` run of `/omo:lsp` needs an allow rule for the MCP tool it calls, such as `mcp(omo_lsp/diagnostics)`.
- **Persistent work.** Use `/omo:ulw-plan` to draft a plan, then `/omo:ulw-execute` or `/omo:ulw-loop` to run it. The workspace ledger records task ownership, transitions, blockers and verification receipts. A later session can inspect and resume the run. `ulw-execute` also interoperates with upstream `.omo/boulder.json` works (`import-boulder` and `start --sync-boulder`), and `SessionStart` surfaces unfinished runs and Boulder works.
- **Teams.** Use `/omo:teammode` for a team with named owners. Antigravity runs the subagents. The local team roster and messages help the lead resume coordination.
- **Git, GitHub, sessions, browser and data.** Use `/omo:git`, `/omo:github`, `/omo:coding-agent-sessions`, `/omo:browser` and `/omo:data-scientist`. The skills identify their own tool and authentication requirements. GitHub writes require user authorization; attaching to personal Chrome may require approval.
- **Installation health.** Run `/omo:doctor`. The diagnostic script checks the installed plugin, strict validation, and tools needed for optional workflows. To update a clean tracking checkout, run `bash scripts/update.sh`. Optional environment flags enable read-only startup update notices (`OMO_AGY_UPDATE_CHECKOUT`) and local session counters (`OMO_AGY_LOCAL_METRICS=1`, honoring `telemetry.enabled: false` in `omo.jsonc`).

For the canonical role names and category requirements, see [upstream agents](docs/upstream-agents.md). The full [compatibility and verification matrix](docs/compatibility.md) lists every shared skill and each LazyCodex component group.

## Comparison with LazyCodex

Baseline comparison against upstream LazyCodex (`packages/omo-codex` at the revision in [upstream.lock.json](upstream.lock.json)):

| Area | LazyCodex (`omo-codex`) | OmO for Antigravity (`omo-antigravity`) | Status / notes |
| --- | --- | --- | --- |
| **Host & packaging** | Codex CLI plugin (`lazycodex-ai` / `sisyphuslabs` marketplace) | Antigravity CLI (`agy`) & T3 Code Antigravity provider plugin | Uses native `agy` plugin install, permissions and UI |
| **Skills** | 29 skills (20 shared + 9 component skills including `lcx-*`) | **35 skills** (28 pinned Senpi/shared + 7 host skills) | Covers all 29 LazyCodex equivalents (`lcx-*` → `doctor`, `report-bug`, `contribute-bug-fix`) plus 6 Senpi skills (`give-me-tips`, `hyperplan`, `mass-ulw`, `omo-relay`, `onboarding`, `visualize`) |
| **Agents & routing** | 12 bundled role TOMLs + managed `default.toml`, per-role model, reasoning effort and `fast` tier | **20 profiles** (7 canonical Senpi roles + 13 helpers including `omo-lead`) | Broader role catalog, mapped to `agy` tiers (`inherit`, `flash`, `pro`); no exact model/reasoning-effort overrides or Senpi category gates |
| **MCP servers** | 4 bundled (`lsp`, `git_bash`, `context7`, `grep_app`) | **Same 4 bundled** (`lsp`, `git_bash`, `context7`, `grep_app`) | Adds MCP roots resolution, shared POSIX `/tmp` fallback socket for long daemon paths, and `.omo`/`.codex`/`~/.gemini` LSP config fallbacks |
| **Rules & edit feedback** | `SessionStart`, `UserPromptSubmit`, `PostToolUse` (rules, `comment-checker`, LSP diagnostics) | `SessionStart` + `PostToolUse` → `PreInvocation` queue drain | Supports rules CLI, chunked full-text nested `AGENTS.md` delivery with PID-reuse-safe drain, `comment-checker` (`MultiEdit` included), and post-edit / LSP rename·format diagnostics |
| **Ultrawork & continuation** | `UserPromptSubmit` (`ultrawork`, `ulw-loop` steering) + `Stop` continuation | `PreInvocation` keyword hook + single-shot idle `Stop` continuation | Bundles Senpi `classify-input` with English/Korean informational & cancellation filtering and `mass-ulw`/`mulw` aliases; no separate `ulw-loop` steering hook |
| **Upstream interop** | `~/.omo/omo.jsonc`, `.omo`/`.codex` LSP configs | `~/.omo/omo.jsonc` & `.omo/omo.jsonc`, `.omo/boulder.json` (`import-boulder`, `--sync-boulder`), `~/.omo/dags`, `.omo`/`.codex` LSP fallbacks | Also auto-discovers T3 Code Antigravity ACP sessions alongside `agy` CLI stores |
| **Host-limited / omitted** | `PostCompact` resets, `SubagentStop` verification, `PreToolUse` spawn/budget guards, thread-title hygiene, global config migration, auto-update bootstrap, PostHog telemetry | Not exposed by `agy` or omitted by design | Verification uses workspace ledgers + gate reviewer; updates use `scripts/update.sh` / opt-in `OMO_AGY_UPDATE_CHECKOUT`; metrics are local opt-in (`OMO_AGY_LOCAL_METRICS=1`); no resident Senpi Kibitzer or RPC scheduler |

## Try the demo

```sh
agy -p '/omo:eval-integrity We claim 94% accuracy on unseen support tickets. We tested 20 prompt variants on the same 100 labeled tickets, chose the highest-scoring variant, and reported its score on those same tickets. Audit the claim briefly.'
```

The recorded audit opened with **Verdict: FAIL** and recommended evaluating the frozen prompt on fresh tickets. [Original one-skill demo](https://github.com/jclee941/omo-antigravity/tree/ce373585f5dbc2ce7739a9351dd3ca9ab9d41845#try-the-demo)

## Verify a checkout

```sh
node scripts/check-upstream.mjs
node --test hooks/*.test.mjs scripts/*.test.mjs skills/{doctor,ulw-execute,mass-ulw}/scripts/*.test.mjs
bash scripts/smoke-test.sh
```

The unit and integration suite runs with Node.js (installing `clangd` exercises the real LSP diagnostic tests). The smoke test uses Bash, jq, Node and agy in a temporary profile without a model login. After installing in a signed-in profile, `bash scripts/test-live.sh` (or `--direct`, with optional `OMO_AGY_TEST_MODEL`) exercises an actual file edit and two named subagents (`explore` and `omo-native-code-reviewer`) using a disposable workspace and your configured account. Model-backed behavior also depends on host tool permissions.

## Source and licenses

The [source lock](upstream.lock.json) pins each official skill source tree in oh-my-openagent. Run `node scripts/check-upstream.mjs --checkout /path/to/oh-my-openagent` to compare the port with the original Senpi skill registry, and `node scripts/sync-agents.mjs /path/to/oh-my-openagent --check` to verify the generated profiles. LazyCodex provides reusable runtime components and an example of adapting OmO to another host. Upstream licenses and notices are retained under `licenses/` and inside individual skill directories. The [runtime provenance](runtime/SOURCE.md) identifies the npm distribution and integrity of the bundled executables.

This community project is independent of the OmO maintainers and Google.
