# OmO for Antigravity CLI

[English](README.md) | [한국어](README.ko.md) | [日本語](README.ja.md) | **简体中文**

将官方 OmO/Senpi 工作流移植至 Antigravity CLI 的独立社区项目。锁定的上游目录定义了 28 个技能和 7 个官方命名子代理。本安装包在完整包含这些组件的基础上，额外提供 7 个宿主集成技能和 13 个 Antigravity 辅助配置，共安装 35 个技能和 20 个代理，并同时注册项目规则、生命周期钩子以及 4 个 MCP 服务器。登录认证、模型选择、子代理调度与权限控制均由 Antigravity 宿主统一管理。

## 安装

在具备 Bash、Node.js 22 及以上版本和 Antigravity CLI（已在 1.5.21 与 1.5.22 上验证）的环境中，于本仓库检出根目录运行：

```sh
bash scripts/install.sh
agy plugin list --json
agy agents
```

安装脚本会将可分发文件暂存至临时目录、执行严格校验（`--strict`），再通过标准 `agy` 命令完成安装。即使本地检出目录包含 Git 套接字或 worktree 元数据也能正常工作。在项目中启动会话：

```sh
agy --agent omo-lead
```

主控代理（`omo-lead`）默认继承当前激活模型。若要为本次会话显式选择 **Orchestrator (Neon)**，可运行 `agy --agent omo-lead --model gemini-pro-orchestrator-neon`。测试账号已验证使用该精确后端 ID 可完整完成对话轮次。另一项 `gemini-4-neon-high` 显示为 **Gemini 4 Neon (High)**。运行 `agy models` 可查看当前账号可用的模型列表。

输入 `/omo:` 可在宿主的斜杠命令选择器中查找技能，选中候选项后按 Tab 补全。使用 `/skills` 查看已安装的完整技能目录。本插件沿用标准 `agy` 提示界面。

### T3 Code

在输入框中选择 **Antigravity** 提供方并指定模型。T3 Code 使用独立的 Antigravity 实例配置目录，其技能选择器会扫描该配置下的 `config/plugins`，因此已安装的 `omo` 目录也必须在该路径下可见。在 Linux 上，仅将该目录符号链接至已启用的本地插件路径，即可让两处安装保持同步。

在 Antigravity 对话中输入 `$` 打开技能选择器，选择 `omo:eval-integrity` 或 `omo:ultrawork` 并输入任务。如果现有会话早于插件安装时间，请先在命令面板执行 **Restart agent session** 再发送下一条消息。内置 T3 提供方支持选择模型与权限模式；若需显式启用自定义主代理 `omo-lead`，请使用上述终端启动命令。[T3 输入框指南](https://github.com/pingdotgg/t3code/blob/bc0f04da94f64b5e487c598761a43b4cf06b2ac9/docs/user/composer.md#commands-and-skills)

`/omo:coding-agent-sessions` 会自动发现 `~/.gemini/antigravity-cli/` 以及 `~/.t3/userdata/providers/antigravity/*/antigravity-acp/` 下的 T3 Code Antigravity ACP 会话存储。

## 使用方法

- **编码开发。** 输入 `ulw: fix the failing configuration test, trace the loader, run the test and review the diff`（依赖图编排可使用 `mass-ulw` 或 `mulw`）。钩子会在过滤英文和韩文常见信息性提问与否定表达的同时加载 ultrawork 工作流，并遵循 `~/.omo/omo.jsonc` 和 `.omo/omo.jsonc` 中的配置（`keyword_detector`、`disabled_skills`、`enabled_skills`、`[native]`）。主控代理可将探索、实现与审查分别委派给不同子代理。只读代理通过 `run_command` 列出和搜索文件。无头（`-p`）运行时的权限设置请参阅[命令权限与沙箱](docs/zh-cn/upstream-agents.md#命令权限)。所有被委派的子代理都会继承项目规则和钩子反馈。
- **代码导航与诊断。** 输入 `/omo:lsp Find the definition of the symbol used at this file and position`。原生文件编辑（包括通过 `comment-checker` 将多处编辑数组 `Edits` 作为 `MultiEdit` 检查）完成后，钩子会将注释检查与语言服务器诊断结果作为系统消息注入下一次模型调用。LSP MCP 服务器会在整个会话期间保持守护进程以复用已启动的语言服务器；在 `PLUGIN_DATA` 路径较长的 POSIX 主机上会改用共享 `/tmp` 回退套接字，并读取 `.omo/lsp-client.json` 和 `~/.gemini/config/lsp-client.json`（支持上游 `.codex` 与 `~/.omo` 回退）。每种语言的首次编辑仍需承担语言服务器启动开销。设置 `OMO_AGY_EDIT_DIAGNOSTICS=0` 可关闭自动诊断，但仍可通过插件 MCP 服务器按需调用诊断与导航。在无头 `-p` 模式下使用 `/omo:lsp` 需要为所调用的 MCP 工具配置允许规则（例如 `mcp(omo_lsp/diagnostics)`）。
- **持久化工作（Persistent work）。** 使用 `/omo:ulw-plan` 起草计划，再用 `/omo:ulw-execute` 或 `/omo:ulw-loop` 执行。工作区台账（ledger）会持久化记录任务归属、状态迁移、阻塞项与验证凭据，便于后续会话检查与续跑。`ulw-execute` 还支持与上游 `.omo/boulder.json` 任务互操作（`import-boulder` 与 `start --sync-boulder`），`SessionStart` 会提示未完成的运行与 Boulder 任务。
- **团队协作。** 使用 `/omo:teammode` 按命名负责人组织团队。实际子代理运行由 Antigravity 负责，本地团队名册与消息记录可帮助主控代理恢复协作编排。
- **Git、GitHub、会话、浏览器与数据。** 使用 `/omo:git`、`/omo:github`、`/omo:coding-agent-sessions`、`/omo:browser` 和 `/omo:data-scientist`。各技能会自行说明所需的工具与认证要求。GitHub 写入操作需要用户授权；连接个人 Chrome 实例时也可能需要审批。
- **安装健康检查。** 运行 `/omo:doctor` 可检查已安装插件、严格校验结果以及可选工作流依赖的外部工具。更新干净的跟踪检出目录请运行 `bash scripts/update.sh`。可选环境变量支持开启启动时只读更新提醒（`OMO_AGY_UPDATE_CHECKOUT`）与本地会话计数（`OMO_AGY_LOCAL_METRICS=1`，受 `omo.jsonc` 中 `telemetry.enabled: false` 控制）。

官方角色名称与类别要求详见[上游代理](docs/zh-cn/upstream-agents.md)；全部共享技能及各 LazyCodex 组件的支持情况详见[兼容性与验证矩阵](docs/zh-cn/compatibility.md)。

## 与 LazyCodex 的对比对照表

基于 [upstream.lock.json](upstream.lock.json) 所锁定修订版本，与上游 LazyCodex（`packages/omo-codex`）的功能对比如下：

| 维度 | LazyCodex (`omo-codex`) | OmO for Antigravity (`omo-antigravity`) | 实现状态 / 说明 |
| --- | --- | --- | --- |
| **宿主与打包** | Codex CLI 插件（`lazycodex-ai` / `sisyphuslabs` 插件市场） | Antigravity CLI（`agy`）及 T3 Code Antigravity 提供方插件 | 直接沿用标准 `agy` 插件安装、权限控制与界面 |
| **技能** | 29 个（20 个共享 + 9 个组件技能，含 `lcx-*`） | **35 个**（28 个锁定上游 + 7 个宿主技能） | 完整对应全部 29 个 LazyCodex 技能（`lcx-*` → `doctor`、`report-bug`、`contribute-bug-fix`），并额外提供 6 个 Senpi 技能（`give-me-tips`、`hyperplan`、`mass-ulw`、`omo-relay`、`onboarding`、`visualize`） |
| **代理与路由** | 12 个内置角色 TOML + 托管 `default.toml`，支持按角色配置模型、推理强度与 `fast` 档位 | **20 个配置**（7 个 Senpi 官方角色 + 13 个辅助角色，含 `omo-lead`） | 角色覆盖更广，映射到 `agy` 档位（`inherit`、`flash`、`pro`）；不支持精确模型/推理强度锁定或 Senpi 类别门控 |
| **MCP 服务器** | 4 个内置（`lsp`、`git_bash`、`context7`、`grep_app`） | **相同 4 个内置**（`lsp`、`git_bash`、`context7`、`grep_app`） | 增加 MCP roots 路径解析、长路径 POSIX `/tmp` 回退套接字以及 `.omo`/`.codex`/`~/.gemini` LSP 配置回退 |
| **规则与编辑反馈** | `SessionStart`、`UserPromptSubmit`、`PostToolUse`（规则、`comment-checker`、LSP 诊断） | `SessionStart` + `PostToolUse` → `PreInvocation` 队列排空 | 支持规则 CLI、防 PID 复用的队列排空与嵌套 `AGENTS.md` 完整分片投递、`comment-checker`（含 `MultiEdit`）以及编辑和 LSP rename·format 后自动诊断 |
| **Ultrawork 与续跑** | `UserPromptSubmit`（`ultrawork`、`ulw-loop` 引导）+ `Stop` 续跑 | `PreInvocation` 关键词钩子 + 空闲时单次 `Stop` 自动续跑 | 内置 Senpi `classify-input`、英/韩语提问与取消过滤以及 `mass-ulw`/`mulw` 别名；未提供独立 `ulw-loop` 引导钩子 |
| **上游互操作** | `~/.omo/omo.jsonc`、`.omo`/`.codex` LSP 配置 | `~/.omo/omo.jsonc` 与 `.omo/omo.jsonc`、`.omo/boulder.json`（`import-boulder`、`--sync-boulder`）、`~/.omo/dags`、`.omo`/`.codex` LSP 回退 | 除 `agy` CLI 会话外，还会自动发现 T3 Code Antigravity ACP 会话存储 |
| **宿主限制 / 未实现** | `PostCompact` 重置、`SubagentStop` 校验、`PreToolUse` 派生/预算守卫、线程标题清理、全局配置迁移、自动更新引导、PostHog 遥测 | `agy` 未暴露或有意省略 | 执行校验由工作区台账 + 门控审查代理承担；更新采用 `scripts/update.sh` / 可选 `OMO_AGY_UPDATE_CHECKOUT`，统计为本地可选（`OMO_AGY_LOCAL_METRICS=1`）；不含常驻 Senpi Kibitzer 与 RPC 调度器 |

## 体验示例

```sh
agy -p '/omo:eval-integrity We claim 94% accuracy on unseen support tickets. We tested 20 prompt variants on the same 100 labeled tickets, chose the highest-scoring variant, and reported its score on those same tickets. Audit the claim briefly.'
```

记录的审计输出以 **Verdict: FAIL** 开篇，并建议在全新的工单样本上评估冻结后的提示词。[早期单技能示例](https://github.com/jclee941/omo-antigravity/tree/ce373585f5dbc2ce7739a9351dd3ca9ab9d41845#try-the-demo)

## 验证本地检出

```sh
node scripts/check-upstream.mjs
node --test hooks/*.test.mjs scripts/*.test.mjs skills/{doctor,ulw-execute,mass-ulw}/scripts/*.test.mjs
bash scripts/smoke-test.sh
```

单元与集成测试套件使用 Node.js 运行（安装 `clangd` 后将同时执行真实 LSP 诊断测试）。冒烟测试仅依赖 Bash、jq、Node 和 `agy`，在临时配置目录中无需登录模型即可完成验证。在已登录配置中完成安装后，可运行 `bash scripts/test-live.sh`（或 `--direct`，可选 `OMO_AGY_TEST_MODEL`），在临时工作区使用当前账号实际测试文件编辑及两个命名子代理（`explore` 与 `omo-native-code-reviewer`）的调用。基于模型的行为同样受宿主工具权限策略约束。

## 来源与许可

[源锁定文件](upstream.lock.json)固定了 `oh-my-openagent` 中每个官方技能的源码树。运行 `node scripts/check-upstream.mjs --checkout /path/to/oh-my-openagent` 可将本移植与原始 Senpi 技能注册表比对，运行 `node scripts/sync-agents.mjs /path/to/oh-my-openagent --check` 可核验生成的代理配置。LazyCodex 提供了可复用的运行时组件及面向其他宿主的适配范例。上游许可证和声明保留在 `licenses/` 与各技能目录中。内置可执行文件的 npm 分发信息与完整性校验和详见[运行时来源](runtime/SOURCE.md)。

本社区项目独立于 OmO 维护者与 Google。
