# OmO for Antigravity CLI

[English](README.md) | [한국어](README.ko.md) | **日本語** | [简体中文](README.zh-cn.md)

公式の OmO/Senpi ワークフローを Antigravity CLI 向けに移植した独立コミュニティプロジェクトです。固定されたアップストリームカタログには 28 個のスキルと 7 個の公式サブエージェントが定義されています。本パッケージではそれらに加え、7 個のホスト連携スキルと 13 個の Antigravity ヘルパープロファイルを含む合計 35 スキル・20 エージェントをインストールします。さらにプロジェクトルール、ライフサイクルフック、4 つの MCP サーバーも登録します。サインイン、モデル、サブエージェント実行および権限管理は Antigravity が担います。

## インストール

Bash、Node.js 22 以降、Antigravity CLI（1.5.21 および 1.5.22 で検証済み）が揃った環境で、本チェックアウトのルートから実行します。

```sh
bash scripts/install.sh
agy plugin list --json
agy agents
```

インストーラーは配布対象ファイルのみを一時ディレクトリへステージングし、厳格検証（`--strict`）を行ったうえで通常の `agy` コマンドでインストールします。Git ソケットやワークツリーのメタデータを含むチェックアウトでも動作します。プロジェクトでセッションを開始するには次を実行します。

```sh
agy --agent omo-lead
```

リードエージェント（`omo-lead`）は現在のアクティブモデルを継承します。このセッションで **Orchestrator (Neon)** を明示的に選択するには、`agy --agent omo-lead --model gemini-pro-orchestrator-neon` を実行してください。検証アカウントではこのバックエンド ID で正常にターン完了することを確認済みです。別エントリの `gemini-4-neon-high` は **Gemini 4 Neon (High)** と表示されます。アカウントで利用可能なモデル一覧は `agy models` で確認できます。

ホストのスラッシュコマンドピッカーで `/omo:` と入力してスキルを検索し、候補を選択して Tab キーで補完します。インストール済み一覧は `/skills` で確認できます。本パッケージは標準の `agy` プロンプト UI をそのまま使用します。

### T3 Code

コンポーザーで **Antigravity** プロバイダーを選択し、そこでモデルを指定します。T3 Code は独自の Antigravity インスタンスプロファイルを使用しており、スキルピッカーはそのプロファイル内の `config/plugins` を走査します。そのため、インストール済みの `omo` ディレクトリをそこからも参照可能にする必要があります。Linux ではそのディレクトリのみを有効なローカルプラグインへシンボリックリンクすることで、双方のインストール状態を同期できます。

Antigravity の会話で `$` を入力してスキルピッカーを開き、`omo:eval-integrity` または `omo:ultrawork` を選択してタスクを入力します。インストール前から開いている既存セッションでは、次のメッセージを送る前にコマンドパレットから **Restart agent session** を実行してください。組み込みの T3 プロバイダーではモデルと権限モードを選択できます。カスタムメインエージェント `omo-lead` を明示的に使う場合は、上記のターミナル起動コマンドを使用してください。[T3 コンポーザーガイド](https://github.com/pingdotgg/t3code/blob/bc0f04da94f64b5e487c598761a43b4cf06b2ac9/docs/user/composer.md#commands-and-skills)

`/omo:coding-agent-sessions` は `~/.gemini/antigravity-cli/` に加えて、`~/.t3/userdata/providers/antigravity/*/antigravity-acp/` 配下の T3 Code Antigravity ACP セッションストアも自動的に検出します。

## 使い方

- **コーディング。** `ulw: fix the failing configuration test, trace the loader, run the test and review the diff` のように入力します（依存関係グラフ実行には `mass-ulw` または `mulw`）。フックは英語・韓国語の単純な質問や否定表現を除外しながら ultrawork ワークフローを読み込み、`~/.omo/omo.jsonc` および `.omo/omo.jsonc` の設定（`keyword_detector`、`disabled_skills`、`enabled_skills`、`[native]`）に従います。リードは探索・実装・レビューを別々のエージェントに委任できます。読み取り専用エージェントは `run_command` 経由でファイル一覧取得・検索を行います。ヘッドレス（`-p`）実行時の権限設定は [コマンド権限とサンドボックス](docs/ja/upstream-agents.md#コマンド権限) を参照してください。委任されたすべてのサブエージェントはプロジェクトルールとフックフィードバックを継承します。
- **ナビゲーションと診断。** `/omo:lsp Find the definition of the symbol used at this file and position` のように実行します。ネイティブのファイル編集（複数編集配列 `Edits` を `MultiEdit` として検査する場合を含む）の後、フックは `comment-checker` および言語サーバーの診断結果を次のモデル呼び出しへシステムメッセージとして送信します。LSP MCP サーバーはセッション全体を通してデーモンを保持して起動済みの言語サーバーを再利用し、`PLUGIN_DATA` パスが長い POSIX 環境では共有の `/tmp` フォールバックソケットを使用します。また `.omo/lsp-client.json` と `~/.gemini/config/lsp-client.json`（アップストリームの `.codex` および `~/.omo` フォールバックを含む）を読み込みます。言語ごとの初回編集時のみサーバー起動コストがかかります。自動診断を無効にするには `OMO_AGY_EDIT_DIAGNOSTICS=0` を設定します。その場合でも、プラグインの MCP サーバー経由のオンデマンド診断やナビゲーションは引き続き利用できます。ヘッドレス `-p` モードで `/omo:lsp` を実行するには、呼び出す MCP ツールへの許可ルール（例: `mcp(omo_lsp/diagnostics)`）が必要です。
- **永続ワーク（Persistent work）。** `/omo:ulw-plan` で計画を作成し、`/omo:ulw-execute` または `/omo:ulw-loop` で実行します。ワークスペース台帳（ledger）にタスクの担当、状態遷移、ブロッカー、検証証跡が記録されるため、後のセッションから状態確認や再開が可能です。`ulw-execute` はアップストリームの `.omo/boulder.json` 作業との相互運用（`import-boulder`、`start --sync-boulder`）にも対応しており、`SessionStart` が未完了の実行と Boulder 作業を通知します。
- **チーム作業。** 担当者名付きのチームで進めるには `/omo:teammode` を使用します。サブエージェントの実実行は Antigravity が担い、ローカルのチーム名簿とメッセージでリードが調整を再開できます。
- **Git、GitHub、セッション、ブラウザ、データ。** `/omo:git`、`/omo:github`、`/omo:coding-agent-sessions`、`/omo:browser`、`/omo:data-scientist` を使用します。各スキルは自身が必要とするツールと認証要件を案内します。GitHub への書き込み操作にはユーザーの認可が必要で、個人の Chrome への接続にも承認が求められる場合があります。
- **インストール状態の診断。** `/omo:doctor` を実行すると、インストール済みプラグイン、厳格検証、オプションワークフローに必要な外部ツールをチェックします。クリーンな追跡チェックアウトを更新するには `bash scripts/update.sh` を実行します。オプションの環境変数により、起動時の読み取り専用更新通知（`OMO_AGY_UPDATE_CHECKOUT`）やローカルセッションカウンター（`OMO_AGY_LOCAL_METRICS=1`、`omo.jsonc` の `telemetry.enabled: false` を尊重）を有効化できます。

公式ロール名とカテゴリ要件は [アップストリームエージェント](docs/ja/upstream-agents.md) を、全共有スキルおよび LazyCodex 各コンポーネント群の対応状況は [互換性と検証マトリクス](docs/ja/compatibility.md) を参照してください。

## デモを試す

```sh
agy -p '/omo:eval-integrity We claim 94% accuracy on unseen support tickets. We tested 20 prompt variants on the same 100 labeled tickets, chose the highest-scoring variant, and reported its score on those same tickets. Audit the claim briefly.'
```

記録された監査出力は **Verdict: FAIL** で始まり、固定したプロンプトを新しいチケットデータセットで評価することを推奨しました。[初期の単一スキルデモ](https://github.com/jclee941/omo-antigravity/tree/ce373585f5dbc2ce7739a9351dd3ca9ab9d41845#try-the-demo)

## チェックアウトの検証

```sh
node scripts/check-upstream.mjs
node --test hooks/*.test.mjs scripts/*.test.mjs skills/{doctor,ulw-execute,mass-ulw}/scripts/*.test.mjs
bash scripts/smoke-test.sh
```

ユニット・統合テストスイートは Node.js で実行されます（`clangd` をインストールすると実 LSP 診断テストも実行されます）。スモークテストはモデルへのログインなしで一時プロファイル上に Bash、jq、Node、`agy` を用いて検証します。サインイン済みプロファイルへインストールした後、`bash scripts/test-live.sh`（または `--direct`、任意で `OMO_AGY_TEST_MODEL` を指定）を実行すると、使い捨てワークスペースと設定済みアカウントを使って実際のファイル編集と 2 つの指定サブエージェント（`explore`、`omo-native-code-reviewer`）の呼び出しを検証できます。モデル駆動の挙動はホストのツール権限設定にも依存します。

## ソースとライセンス

[ソースロック](upstream.lock.json) は `oh-my-openagent` 内の各公式スキルソースツリーを固定しています。`node scripts/check-upstream.mjs --checkout /path/to/oh-my-openagent` で元の Senpi スキルレジストリと比較でき、`node scripts/sync-agents.mjs /path/to/oh-my-openagent --check` で生成済みプロファイルの整合性を検証できます。LazyCodex は再利用可能なランタイムコンポーネントと他ホスト移植のリファレンスを提供します。アップストリームのライセンスおよび通知は `licenses/` と各スキルディレクトリ内に保持されています。バンドル済み実行ファイルの npm 配布情報と整合性ハッシュは [ランタイムの由来](runtime/SOURCE.md) を参照してください。

本コミュニティプロジェクトは OmO メンテナーおよび Google とは独立しています。
