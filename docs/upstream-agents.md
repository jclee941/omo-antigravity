# OmO Native agents on Antigravity

**English** | [한국어](ko/upstream-agents.md) | [日本語](ja/upstream-agents.md) | [简体中文](zh-cn/upstream-agents.md)

The Senpi task registry builds seven named subagents from the four curated read-only definitions and the three verification definitions. Antigravity loads one Markdown profile for each canonical name. The pinned registry, definitions and resolver are the source for this mapping. [Names](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/senpi-task/src/agents/builtin/names.ts) · [Registry assembly](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/senpi-task/src/agents/builtin/index.ts)

| Native name | AgY tier | Role and observable output |
| --- | --- | --- |
| `explore` | flash | Search local files and callers; return the structured files, answer and next steps. |
| `librarian` | flash | Find primary documentation and version-specific source permalinks; return evidence and its limits. |
| `plan-consultant` | pro | Analyze intent and gaps in an explicitly requested plan. Return planner directives and executable QA criteria. |
| `plan-reviewer` | pro | Read one saved plan, verify references, startability, QA and intended outcomes, and return OKAY or REJECT. |
| `omo-native-code-reviewer` | pro | Inspect the diff, tests and evidence; write the code review, recommendation and blockers. |
| `omo-native-qa-executor` | pro | Exercise the real surface and write the manual QA matrix and evidence references. |
| `omo-native-gate-reviewer` | pro | Recheck artifacts from implementation, review and QA against the user outcome; write the final gate decision. |

The four curated profiles read files with `read_file` and list or search files with `run_command` (`ls`, `find`, `rg` or `grep`). The librarian also has host web search. Senpi's curated shell and provider-specific search broker is unavailable in those profiles. The three verification profiles can run commands and write their evidence. AgY enforces its tool and command permissions; report-only write scope is a role instruction. The lead supplies a workspace evidence directory. Host tools and capabilities available to the lead can supply further evidence to a delegate.

The source resolver also recognizes the retired spellings `omo-senpi-code-reviewer`, `omo-senpi-qa-executor`, and `omo-senpi-gate-reviewer`. Antigravity callers use the corresponding `omo-native-*` names. [Upstream alias resolver](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/senpi-task/src/agents/builtin/legacy-agent-names.ts)

### Command permissions

In agy 1.5.22, headless mode (`agy -p`) denies a command when it would require interactive approval. For example, a profile that needs ripgrep can grant `"permissions": {"allow": ["command(rg)"]}` in `settings.json`. The rule matches a command prefix. A read-only agent with shell access still relies on its role instructions to limit what it does.

To request terminal restrictions explicitly, pass `--sandbox` (for example, `agy --sandbox --mode accept-edits -p "…"`). The allow rule controls approval for the command.

### Categories and model gates

Senpi categories select an executor and append domain instructions. A category and a named subagent have different resolution rules. Every built-in category checks whether an allowed provider/model fallback is available. Four also impose an explicit model gate. Names in this table identify upstream contracts; AgY's host model selector exposes its own tiers. [Category assembly and viability](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/senpi-task/src/category/builtins.ts) · [Exact pinned gate inventory](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/senpi-task/src/category/resolve-category.test.ts)

| Senpi categories | Upstream availability condition |
| --- | --- |
| `architect` | An allowed provider serves `claude-fable-5-2` or `claude-fable-5-1`. |
| `ultrabrain`, `deep-high` | An allowed provider serves exact model `gpt-6.2-astra`. |
| `deep-low` | An allowed provider serves exact model `gpt-6.2-sol`. |
| `visual-engineering`, `artistry`, `writing`, `quick`, `unspecified-low`, `unspecified-high` | An allowed provider serves at least one fallback rung. No additional exact-model gate. |

An explicit upstream category override changes the upstream resolver's behavior. This plugin does not read Senpi provider configuration or credentials. An AgY tier such as `pro` cannot attest to an upstream gate. If a request requires an exact category, report the missing routing capability. For ordinary implementation requests a lead may assign an AgY worker by scope and name it as the executor.

### AgY helpers

The primary agent is `omo-lead`. The existing `omo-explorer`, `omo-librarian`, `omo-planner`, `omo-metis`, `omo-momus`, `omo-reviewer`, `omo-qa`, `omo-gate`, `omo-fidelity`, `omo-worker-low`, `omo-worker` and `omo-worker-high` remain available to existing workflows. Every subagent profile inherits customizations, so project rules reach the agent that reads a file, and comment-checker feedback and language-server diagnostics reach the agent that edits it. No subagent inherits user MCP servers. Their narrower permissions and host-specific tiers remain as documented in the profiles. For example, the compatibility reviewer returns read-only findings while the native code reviewer also writes its report.

### Reproduce the generated profiles

From this checkout, point the generator at a local upstream clone containing the pinned commit:

```sh
node scripts/sync-agents.mjs /path/to/oh-my-openagent --check
agy plugin validate --strict --json .
```

Without `--check`, the generator updates the seven canonical profiles. It reads Git objects at the pinned SHA and translates the upstream prompts, evidence locations and tool names (including `omo_lsp` operations in `plan-consultant`) to AgY. The helper profiles are maintained in this project.
