# Antigravity 版本支持范围

[English](../compatibility.md) | [한국어](../ko/compatibility.md) | [日本語](../ja/compatibility.md) | **简体中文**

0.2.0 版本对齐[源锁定文件](../../upstream.lock.json)所固定提交的官方原生 OmO/Senpi 版本，以其[技能装配脚本](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-senpi/plugin/scripts/sync-skills.mjs)和[七角色注册表](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/senpi-task/src/agents/builtin/names.ts)作为基线。宿主集成亦参考了 [ffaca0e 处的 20 个共享技能](https://github.com/code-yeongyu/oh-my-openagent/tree/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/shared-skills/skills)、[Codex 组件清单](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-codex/plugin/.codex-plugin/plugin.json)与[技能装配脚本](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-codex/plugin/scripts/sync-skills.mjs)。本移植始于 [#15966](https://github.com/code-yeongyu/oh-my-openagent/issues/15966)。目标宿主为 Antigravity CLI，其工具与权限体系始终具有最终权威性。

## 技能目录

下列名称均安装为 `/omo:<name>`，直接调用宿主原生工具或指向随包分发的辅助脚本。由于 6 个未修改的上游说明正文超出了 `agy` 1.5.21 的 24,000 字节加载限制（`frontend`、`refactor`、`remove-ai-slops`、`ulw-execute`、`ulw-research`、`visual-qa`），本版本保持入口文件（`SKILL.md`）精简，并将补充参考资料拆分随包分发。

| 能力领域 | 技能 | 执行表面 |
| --- | --- | --- |
| 本地工程 | `ast-grep`, `debugging`, `git`, `init-deep`, `programming`, `refactor`, `remove-ai-slops` | 工作区工具、Git、真实调试器或 AST CLI、子代理及内置参考资料 |
| 连接工具与数据 | `github`, `lsp-setup`, `coding-agent-sessions`, `data-scientist` | 内置 Bun 客户端、LSP 守护进程、已安装语言服务器、本地 `agy` 与 T3 Code ACP 会话存储及数据引擎 |
| Web 与设计 | `browser`, `ultimate-browsing`, `frontend`, `visual-qa` | Antigravity 浏览器或任务自有浏览器、公开内容、设计来源、真实截图与采集辅助工具 |
| 评估与验证 | `eval-integrity`, `review-work` | 独立评估审计与独立代码/QA 审查 |
| 规划与执行 | `ulw-plan`, `ulw-execute`, `ulw-research` | 计划脚手架、工作区检查点与凭据、来源快照、报告工具及任务委派 |
| 原生 Senpi 工作流（结合 `agy` 工具） | `give-me-tips`, `hyperplan`, `mass-ulw`, `omo-relay`, `onboarding`, `visualize` | 安装提示、审慎规划、带检查点的依赖图、可用会话/设备发现、配置分析与本地可视化输出 |
| 原生工作流与宿主扩展 | `ultrawork`, `ulw-loop`, `teammode`, `lsp`, `rules`, `comment-checker` | 原生关键词/斜杠触发、持久化运行、团队状态、语言智能、项目规则匹配与编辑反馈 |
| 维护 | `doctor`, `report-bug`, `contribute-bug-fix` | `lcx-doctor`、`lcx-report-bug`、`lcx-contribute-bug-fix` 的移植版本；先做本地验证与复现，再将缺陷路由给实际责任方 |

原生浏览器与公开来源类技能仅用于处理用户有权访问的内容。部分实际工作流依赖 Chrome、浏览器运行器、Bun、Python 模块、调试器、语言服务器或已认证服务，仅安装插件本身无法确保这些前置依赖存在。

## 运行时与生命周期

| 集成关注点 | Antigravity 实现 | 边界与限制 |
| --- | --- | --- |
| 宿主引导与更新 | 采用标准的 `agy` 校验、安装、启用/禁用与卸载流程。源码更新脚本对跟踪分支执行 fast-forward 后重新运行安装并校验已安装版本。 | 更新由用户主动触发；设置 `OMO_AGY_UPDATE_CHECKOUT` 可开启带来源冷却期的只读 `SessionStart` 更新提示。不会写入全局 Codex 配置、可执行文件或模型配置。 |
| 角色与路由 | 提供[7 个官方 Senpi 配置](upstream-agents.md)以及辅助配置：`omo-lead`、`omo-explorer`、`omo-librarian`、`omo-planner`、`omo-metis`、`omo-momus`、`omo-worker-low`、`omo-worker`、`omo-worker-high`、`omo-qa`、`omo-reviewer`、`omo-fidelity`、`omo-gate`。每个代理定义声明各自的工具权限与模型层级。因 `agy` 无原生目录列表/搜索工具，只读代理通过 `run_command`（`ls`、`find`、`rg`、`grep`）列出与搜索文件。所有子代理均继承自定义配置，且均不继承用户 MCP 服务器。 | 无头模式下由 `agy` 通过[命令权限与沙箱](upstream-agents.md#命令权限)控制 Shell 访问。继承自定义配置会为子代理首次模型调用增加约 2,700 个输入 token。Antigravity 依据登录账号解析 `inherit`、`flash` 与 `pro`，后端 ID 及并发上限可能变化。 |
| Ultrawork 与引导 | 通过原生斜杠技能与 `PreInvocation` 关键词钩子触发，并基于本轮近期转录去重；工作流正文取自已安装技能。支持 `mass-ulw` / `mulw` 别名，并在激活前读取 `~/.omo/omo.jsonc`（`omo.json`）与 `.omo/omo.jsonc`（`omo.json`）中的 `keyword_detector`、`disabled_skills`、`enabled_skills` 和 `[native]`。 | 内置原生关键词分类器会屏蔽引用、否定与转述文本；宿主适配器负责斜杠展开，并抑制英文与韩文中的常见信息性提问及否定表达。 |
| 规则与编辑反馈 | 结合原生 AGENTS 规则与上游 OmO 规则匹配器。`SessionStart` 注入静态项目指令；读取文件与成功写入后按会话 ID 将匹配规则入队；`PreInvocation` 将排队反馈作为系统消息送达模型。钩子同时补足宿主与匹配器未覆盖的文件：`.omo/rules` 与 `.claude/rules` 中无 frontmatter 的规则文件、根目录 `.cursorrules`、项目无 `AGENTS.md` 或 `GEMINI.md` 时的根目录 `CLAUDE.md`，以及读写子目录文件时对应路径下的嵌套 `AGENTS.md`。 | `agy` 的 `PostToolUse` 仅接受空结果，因此反馈在下一次模型调用时送达。子代理因继承自定义配置同样会收到这些反馈。`agy` 无会话结束事件，闲置满 30 天的规则与反馈状态会在新会话启动时清理。不提供 Codex 的 `PostCompact` 事件。 |
| 注释检查与诊断 | 原生编辑（含以 `MultiEdit` 形式送检的多编辑数组 `Edits`）默认调用 `comment-checker check` 并请求语言服务器诊断。检查器退出码 2 时的反馈及语言服务器诊断结果均作为系统消息注入下一次模型调用。LSP MCP 服务器在整个会话期间维持守护进程以复用已启动的语言服务器。通过 `omo_lsp` 执行 rename 或 format 也会对最多 5 个受变更文件提供同样的规则与诊断反馈。 | 每种语言首次编辑仍需承担服务器启动时间。`agy` 自 1.5.22 起向钩子传递工具返回值；更早版本仅检查传给 rename/format 参数的单个文件。检查器与语言服务器属于外部依赖。设置 `OMO_AGY_EDIT_DIAGNOSTICS=0` 可关闭自动诊断，按需 MCP 诊断仍然可用。 |
| MCP | 插件声明 `omo_lsp`、`omo_git_bash`、`omo_context7` 与 `omo_grep_app`，并随包分发运行时文件与许可证。LSP 项目配置使用 `.omo/lsp-client.json`（路径未越出工作区时回退到 `.codex/lsp-client.json`），用户配置使用 `~/.gemini/config/lsp-client.json`（依次回退到 `~/.omo/lsp-client.json` 与 `~/.codex/lsp-client.json`）。由于 `agy` 在插件目录启动 MCP 服务器，LSP 服务器会向 `agy` 请求 MCP 根目录并据此解析文件路径与项目配置。在守护进程目录过长的 POSIX 主机上，LSP 客户端与守护进程会复用存活主进程的已记录套接字，或将回退套接字置于 `/tmp` 而非按运行隔离的 `TMPDIR`。 | Git Bash 命令执行为原生 Windows 能力。远程 MCP 依赖网络与服务可用性。`agy` 强制执行 MCP 权限策略，无头 `-p` 运行需为每个被调用的 MCP 工具配置允许规则（如 `mcp(omo_lsp/diagnostics)`）。 |
| 团队、凭据与续跑 | 实际子会话与消息由 Antigravity 托管。工作区本地日志保存计划摘要、任务迁移与验证凭据。`ulw-execute` 可接管未完成的上游 `.omo/boulder.json` 任务（`import-boulder`）或将运行结果反向镜像写入（`--sync-boulder`），通过文件锁串行原子写入并拒绝损坏或冲突的绑定；`SessionStart` 亦会提示未完成的 Boulder 任务。团队助手维护角色分配与会话绑定。若显式指定的 `/omo:ulw-loop <run-id>` 或 `/omo:ulw-execute <run-id>` 仍有可执行任务，空闲时可在 `Stop` 触发一次续跑；启动时也会报告未完成的运行。 | 被取消的轮次与阻塞运行会停止。进程退出后恢复需要活跃会话。执行者核验由代理门控与凭据台账承担，`agy` 不提供 Codex 的 `SubagentStop` 钩子。 |
| 目标、预算、线程标题与遥测 | 目标以持久化计划表示；模型预算与会话标题由 `agy` 管理。除非上游 `omo.jsonc` 禁用（`telemetry.enabled: false`），`OMO_AGY_LOCAL_METRICS=1` 会在 `PLUGIN_DATA` 中记录本地会话日期与模型条目。 | 不提供 Codex 目标预算拦截或线程标题 API，也不会向上游分析服务上报数据。 |
| 输入补全 | 已发布的技能名称会出现在 `agy` 原生斜杠命令菜单中。 | 不安装独立终端客户端或通用下一条提示幽灵文本。 |

Google 官方文档说明了可用的[插件组件](https://antigravity.google/docs/build-plugins)、[钩子事件](https://antigravity.google/docs/hooks)、[子代理能力](https://antigravity.google/docs/subagents)与[权限检查](https://antigravity.google/docs/cli-permissions)。能力映射并不意味着与 Codex 配置、代理 TOML 或会话数据库的二进制兼容。

## 已验证内容

- **发现机制：** 严格包校验、未登录全新配置正常安装、已启用插件清单、主代理发现以及已登录状态下的 `/skills` 枚举。安装包暴露 35 个技能、20 个代理、2 组钩子、4 个 MCP 服务器和 1 条原生规则。
- **代理执行：** `omo-lead` 调用 `omo-explorer`、将临时文件中的缓存数由 8 修改为 17，并调用 `omo-reviewer`，验证了文件内容与两次命名委派。当前的 `scripts/test-live.sh` 用例还验证了 `explore` 与 `omo-native-code-reviewer` 之间隔离的 `review-token.txt` 交接（`--direct` 模式验证 0 次子代理调用）。
- **全部角色注册：** 主控代理通过多组小型运行实际启动了全部 12 种 `agy` 辅助子代理类型，每条子转录均包含原生文件读取及预期标识符。在显式指定主控模型为 `gemini-pro-orchestrator-neon` 时，explorer 与 reviewer 均成功向主控返回结果。该项验证了调度、工具访问与结果回传，不代表覆盖专家角色可能承担的全部任务。
- **MCP 路由：** 在已登录 `agy` 会话中，Linux Git Bash 诊断返回了平台状态，Context7 解析出了 React 官方文档 ID，grep.app 对公开源码查询返回了正常的空结果。原生 Windows Shell 执行尚未测试。
- **语言工具：** 在真实 `agy` 轮次中对 C 源码调用 `omo_lsp/diagnostics`，直接收到 `clang` 报出的 1:24 处未声明标识符 `missing_ledger` 错误，无需执行 Shell 命令。
- **工作流状态：** 使用独立进程验证了并发任务迁移、阻塞状态拒绝完成、重试、恢复、损坏历史、计划变更、团队名册绑定及来源引用校验。
- **上游互操作与运行时回归：** `scripts/upstream-integration.test.mjs` 及钩子/工作流测试套件验证了 `omo.jsonc` 解析与 `[native]` 优先级、`.omo/boulder.json` 导入/`--sync-boulder`/锁串行化/损坏与冲突绑定拒绝、跨 `TMPDIR` 的 POSIX `/tmp` LSP 套接字回退、`.codex` 符号链接越界防护、`MultiEdit` 注释检查、`verify-lsp` 守护进程目录优先级，以及 T3 Code Antigravity ACP 会话自动发现。
- **技能辅助脚本：** 验证了与匹配字符串及注释共存的 AST 预览/应用、调试器断点、Git 历史、公开只读 GitHub 请求、本地会话检索、DuckDB 与 Polars 聚合、Chromium 交互及两种尺寸的浅色/深色截图取证。
- **安装与生命周期：** `doctor` 正确识别了健康、禁用与内容漂移的安装状态；使用临时 Git 远端验证了 fast-forward 更新、拒绝脏工作区及拒绝分叉历史。钩子测试覆盖了普通提示、英文与韩文信息性提及屏蔽、读取后作用域规则注入、跨会话隔离、续跑守卫及可选本地指标。
- **验证边界：** 代表性运行仅证明已测路径有效；目录发现与运行时验证衡量的是不同属性，并未覆盖所有语言服务器、浏览器登录态、账号类型、操作系统、远程写入以及完整生产级研究/发布长流程。

## Senpi 引擎边界

默认技能目录只是上游多个功能面之一。描述某项能力的技能本身不会授予访问上游账号、设备或服务的权限。

- **工作流与团队。** `mass-ulw` 技能包含上游 DAG 编译器及用于本地检查点、依赖与重试管理的 `agy` 侧驱动器。`agy` 的任务委派与凭据记录均为显式执行。Senpi 的常驻调度器、RPC 工作节点与进程恢复属于独立的原生服务。[上游 DAG](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-senpi/src/components/task/dag-tool.ts)
- **记忆与模型路由。** Senpi 的 Kibitzer 是拥有独立模型、事件连线和基于 Git 的记忆存储的常驻记忆子进程。`agy` 不提供该组件或 Senpi 提供方注册表。本插件既不导入账号凭据，也不启动隐藏的记忆模型；宿主模型层级无法替代严格的上游提供方门控。[Kibitzer](https://github.com/code-yeongyu/oh-my-openagent/tree/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-senpi/src/components/memory/kibitzer) · [模型门控](upstream-agents.md)
- **设备中继与电脑操控。** `omo-relay` 技能包含原生 SDK 契约及本地转录路径。真实设备驱动或跨账号/会话传输需要已授权的连接主机和在线服务，本地夹具无法证明远程连通性。[中继源码](https://github.com/code-yeongyu/oh-my-openagent/tree/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-senpi/skills/omo-relay)
- **条件式 X 搜索。** 官方 Senpi 将该技能置于默认 28 项注册表之外，并绑定至凭据工具。本 `agy` 插件未分发任何 X 凭据集成。[条件式装配](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-senpi/plugin/scripts/stage-x-search-skill.mjs)
