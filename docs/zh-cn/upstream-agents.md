# Antigravity 上的 OmO Native 代理

[English](../upstream-agents.md) | [한국어](../ko/upstream-agents.md) | [日本語](../ja/upstream-agents.md) | **简体中文**

Senpi 任务注册表由 4 个精选只读定义与 3 个验证定义构成 7 个官方命名子代理。Antigravity 为每个官方名称加载一份 Markdown 配置文件。锁定的注册表、定义与解析器是该映射的唯一依据。[名称清单](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/senpi-task/src/agents/builtin/names.ts) · [注册表装配](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/senpi-task/src/agents/builtin/index.ts)

| 官方名称 | AgY 层级 | 角色与可观测输出 |
| --- | --- | --- |
| `explore` | flash | 搜索本地文件与调用方，返回结构化文件清单、解答与后续步骤。 |
| `librarian` | flash | 查找一手官方文档与对应版本的源码永久链接，返回证据及其边界。 |
| `plan-consultant` | pro | 分析显式请求计划中的意图与缺口，返回规划指导与可执行 QA 标准。 |
| `plan-reviewer` | pro | 阅读单份已保存计划，校验引用路径、可启动性、QA 与预期产出，返回 `OKAY` 或 `REJECT`。 |
| `omo-native-code-reviewer` | pro | 审查代码差异、测试与凭据，输出代码审查报告、建议与阻塞项。 |
| `omo-native-qa-executor` | pro | 在真实表面执行操作，输出手工 QA 矩阵与证据引用。 |
| `omo-native-gate-reviewer` | pro | 对照用户目标复核实现、审查与 QA 产物，给出最终门控裁定。 |

4 个精选配置通过 `read_file` 读取文件，并通过 `run_command`（`ls`、`find`、`rg`、`grep`）列出与搜索文件；`librarian` 同时具备宿主网络搜索（`search_web`）权限。Senpi 专属的受控 Shell 与按提供方区分的搜索代理在这些配置中不可用。3 个验证配置可以执行命令并写入凭据文件。工具与命令权限由 `agy` 宿主强制执行，仅写报告的范围约束由角色指令规定。工作区凭据目录由主控代理提供，主控代理也可利用自身可用的宿主工具与能力向委派代理补充更多证据。

上游源码解析器同时识别已弃用拼写 `omo-senpi-code-reviewer`、`omo-senpi-qa-executor` 和 `omo-senpi-gate-reviewer`；Antigravity 调用方应统一使用对应的 `omo-native-*` 名称。[上游别名解析器](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/senpi-task/src/agents/builtin/legacy-agent-names.ts)

### 命令权限

在 `agy` 1.5.22 中，无头模式（`agy -p`）会拒绝所有需要交互式审批的命令。例如，需要 ripgrep 的配置可在 `settings.json` 中添加 `"permissions": {"allow": ["command(rg)"]}`。该规则按命令前缀匹配。拥有 Shell 访问权限的只读代理仍依赖其角色指令限制实际操作范围。

如需显式请求终端沙箱限制，请传入 `--sandbox`（例如 `agy --sandbox --mode accept-edits -p "…"`）。命令是否获批由 allow 规则控制。

### 类别与模型门控

Senpi 类别用于选择执行器并附加领域指令。类别与命名子代理遵循不同的解析规则。每个内置类别都会检查是否存在可用的允许提供方/模型回退项，其中 4 个还施加了显式精确模型门控。下表名称标识上游契约，`agy` 宿主模型选择器则提供自身层级。[类别装配与可用性](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/senpi-task/src/category/builtins.ts) · [锁定门控清单](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/senpi-task/src/category/resolve-category.test.ts)

| Senpi 类别 | 上游可用条件 |
| --- | --- |
| `architect` | 允许的提供方提供 `claude-fable-5-2` 或 `claude-fable-5-1`。 |
| `ultrabrain`, `deep-high` | 允许的提供方提供精确模型 `gpt-6.2-astra`。 |
| `deep-low` | 允许的提供方提供精确模型 `gpt-6.2-sol`。 |
| `visual-engineering`, `artistry`, `writing`, `quick`, `unspecified-low`, `unspecified-high` | 允许的提供方至少提供一个回退层级，无额外精确模型门控。 |

显式上游类别覆盖会改变上游解析器的行为。本插件不会读取 Senpi 提供方配置或凭据。诸如 `pro` 的 `agy` 层级无法证明满足上游精确门控。如果任务要求特定精确类别，应如实报告缺少对应路由能力。对于常规实现需求，主控代理可按任务范围指派 `agy` 工作代理作为执行器。

### AgY 辅助代理

主代理为 `omo-lead`。既有的 `omo-explorer`、`omo-librarian`、`omo-planner`、`omo-metis`、`omo-momus`、`omo-reviewer`、`omo-qa`、`omo-gate`、`omo-fidelity`、`omo-worker-low`、`omo-worker` 和 `omo-worker-high` 仍可供现有工作流使用。所有子代理配置都会继承自定义设置，因此项目规则能够触达读取文件的代理，注释检查反馈与语言服务器诊断也能触达编辑文件的代理；没有任何子代理会继承用户 MCP 服务器。各配置中文档化的收窄权限与宿主特定层级保持不变，例如兼容版审查器（`omo-reviewer`）仅返回只读意见，而原生代码审查器（`omo-native-code-reviewer`）还会落盘撰写报告。

### 复现生成的配置

在本检出目录中，将生成器指向包含锁定提交的本地上游克隆仓库：

```sh
node scripts/sync-agents.mjs /path/to/oh-my-openagent --check
agy plugin validate --strict --json .
```

省略 `--check` 时，生成器会重新生成 7 个官方配置。它直接读取锁定 SHA 对应的 Git 对象，并将上游提示词、凭据路径与工具名称（包括 `plan-consultant` 中的 `omo_lsp` 操作）转换为 `agy` 格式。辅助代理配置则在本项目中直接维护。
