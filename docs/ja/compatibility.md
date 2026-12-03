# Antigravity エディションのサポート範囲

[English](../compatibility.md) | [한국어](../ko/compatibility.md) | **日本語** | [简体中文](../zh-cn/compatibility.md)

バージョン 0.2.0 は [ソースロック](../../upstream.lock.json) に固定されたリビジョンの公式ネイティブ OmO/Senpi エディションに準拠しています。[スキルアセンブリ](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-senpi/plugin/scripts/sync-skills.mjs) と [7 ロールレジストリ](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/senpi-task/src/agents/builtin/names.ts) がベースラインです。ホスト統合のリファレンスとして、[ffaca0e 時点の 20 共有スキル](https://github.com/code-yeongyu/oh-my-openagent/tree/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/shared-skills/skills)、[Codex コンポーネントマニフェスト](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-codex/plugin/.codex-plugin/plugin.json)、[スキルアセンブリ](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-codex/plugin/scripts/sync-skills.mjs) も参照しています。本移植は [#15966](https://github.com/code-yeongyu/oh-my-openagent/issues/15966) から始まりました。対象ホストは Antigravity CLI であり、ツールおよび権限システムはホスト側が最終権限を持ちます。

## スキルカタログ

以下の各名称は `/omo:<name>` としてインストールされます。各エントリはホストのネイティブツールを使用するか、同梱ヘルパーを指します。未改変のアップストリーム指示本文のうち 6 つ（`frontend`、`refactor`、`remove-ai-slops`、`ulw-execute`、`ulw-research`、`visual-qa`）は `agy` 1.5.21 の 24,000 バイトのローダー制限を超えていたため、本エディションではエントリポイント（`SKILL.md`）を簡潔に保ち、補足資料を別ファイルとして同梱しています。

| 機能領域 | スキル | 実行サーフェス |
| --- | --- | --- |
| ローカルエンジニアリング | `ast-grep`, `debugging`, `git`, `init-deep`, `programming`, `refactor`, `remove-ai-slops` | ワークスペースツール、Git、実デバッガーまたは AST CLI、サブエージェント、同梱リファレンス |
| 連携ツールとデータ | `github`, `lsp-setup`, `coding-agent-sessions`, `data-scientist` | 同梱 Bun クライアント、LSP デーモン、導入済み言語サーバー、ローカル `agy` および T3 Code ACP セッションストア、データエンジン |
| Web とデザイン | `browser`, `ultimate-browsing`, `frontend`, `visual-qa` | Antigravity ブラウザまたはタスク専用ブラウザ、公開コンテンツ、デザインソース、実スクリーンショットおよびキャプチャヘルパー |
| 評価と検証 | `eval-integrity`, `review-work` | 独立した評価監査およびコード/QA の独立レビュー |
| 計画と実行 | `ulw-plan`, `ulw-execute`, `ulw-research` | 計画スキャフォールディング、ワークスペースチェックポイントと証跡、ソーススナップショット、レポートツールおよび委任 |
| ネイティブ Senpi ワークフロー（`agy` ツール連携） | `give-me-tips`, `hyperplan`, `mass-ulw`, `omo-relay`, `onboarding`, `visualize` | インストールヒント、熟議型プランニング、チェックポイント付き依存グラフ、利用可能なセッション/デバイス検出、設定分析、ローカル可視化出力 |
| ネイティブワークフローとホスト拡張 | `ultrawork`, `ulw-loop`, `teammode`, `lsp`, `rules`, `comment-checker` | ネイティブキーワード/スラッシュ起動、永続実行、チーム状態管理、言語インテリジェンス、プロジェクトルール照合、編集フィードバック |
| 保守 | `doctor`, `report-bug`, `contribute-bug-fix` | `lcx-doctor`、`lcx-report-bug`、`lcx-contribute-bug-fix` の移植版。ローカル検証と再現を行い、不具合を本来の所有者へ振り分け |

ネイティブブラウザおよび公開ソース系スキルは、ユーザーがアクセス権を持つコンテンツを対象とします。一部の実用ワークフローには Chrome、ブラウザランナー、Bun、Python モジュール、デバッガー、言語サーバー、または認証済みサービスが必要であり、インストールのみでそれらの前提条件が整うわけではありません。

## ランタイムとライフサイクル

| 統合領域 | Antigravity での実装 | 境界と制約 |
| --- | --- | --- |
| ホストのブートストラップと更新 | 通常の `agy` 検証・インストール・有効化/無効化・アンインストールを使用します。ソースアップデータは追跡ブランチを fast-forward し、インストーラーを実行して導入バージョンを検証します。 | 更新はユーザーが起動します。`OMO_AGY_UPDATE_CHECKOUT` を設定すると、ソースごとのクールダウン付き読み取り専用 `SessionStart` 更新通知が有効になります。グローバルの Codex 設定・実行ファイル・モデルプロファイルは配置しません。 |
| ロールとルーティング | [7つの公式 Senpi プロファイル](upstream-agents.md) に加え、ヘルパープロファイル（`omo-lead`、`omo-explorer`、`omo-librarian`、`omo-planner`、`omo-metis`、`omo-momus`、`omo-worker-low`、`omo-worker`、`omo-worker-high`、`omo-qa`、`omo-reviewer`、`omo-fidelity`、`omo-gate`）を提供します。各エージェント定義は独自のツールアクセスとモデルティアを指定します。`agy` にはネイティブの一覧・検索ツールがないため、読み取り専用エージェントは `run_command`（`ls`、`find`、`rg`、`grep`）で一覧・検索を行います。すべてのサブエージェントプロファイルはカスタマイズを継承し、ユーザー MCP サーバーは継承しません。 | ヘッドレス実行では、`agy` が [コマンド権限とサンドボックス](upstream-agents.md#コマンド権限) でシェルアクセスを制御します。カスタマイズの継承により、サブエージェントの初回モデル呼び出しに約 2,700 入力トークンが追加されます。Antigravity はサインイン中のアカウントに応じて `inherit`、`flash`、`pro` を解決し、バックエンド ID や同時実行数は変動する場合があります。 |
| Ultrawork とステアリング | ネイティブスラッシュスキルおよび `PreInvocation` キーワードフックで動作し、現在ターンの直近トランスクリプトに対して重複注入を防止します。ワークフロー本文はインストール済みスキルから読み込みます。`mass-ulw` / `mulw` エイリアスに対応し、起動前に `~/.omo/omo.jsonc`（`omo.json`）および `.omo/omo.jsonc`（`omo.json`）の `keyword_detector`、`disabled_skills`、`enabled_skills`、`[native]` を読み込みます。 | 同梱のネイティブキーワード分類器は引用・否定・伝聞テキストをマスクします。ホストアダプターはスラッシュ展開を処理し、英語・韓国語の一般的な質問や否定表現を抑制します。 |
| ルールと編集フィードバック | ネイティブ AGENTS ルールとアップストリーム OmO ルールマッチャーを組み合わせます。`SessionStart` が静的なプロジェクト指示を供給し、ファイル読み込みや成功した書き込み時に会話 ID ごとへ一致ルールをキュー投入します。`PreInvocation` が待機中のフィードバックをシステムメッセージとしてモデルへ届けます。フックはホストやマッチャーが拾わないファイルも補完します：`.omo/rules` と `.claude/rules` 内のフロントマターなしルールファイル、ルートの `.cursorrules`、`AGENTS.md` / `GEMINI.md` がない場合のルート `CLAUDE.md`、配下ファイルの読み書き時のサブディレクトリ `AGENTS.md`。 | `agy` の `PostToolUse` は空の応答のみを受け付けるため、フィードバックは次のモデル呼び出しで届けられます。サブエージェントもカスタマイズを継承するため同じフィードバックが届きます。`agy` にセッション終了イベントはないため、30 日間アイドル状態のルール・フィードバック状態はセッション開始時に削除されます。Codex の `PostCompact` イベントは提供されません。 |
| コメントチェッカーと診断 | ネイティブ編集（複数編集配列 `Edits` を `MultiEdit` として渡す場合を含む）はデフォルトで `comment-checker check` を呼び出し、言語サーバー診断を要求します。チェッカーの終了コード 2 のフィードバックと言語サーバーの診断結果は、いずれも次のモデル呼び出しへシステムメッセージとして送信されます。LSP MCP サーバーはセッション全体を通してデーモンを保持するため、以降の編集は起動済みの言語サーバーを再利用します。`omo_lsp` 経由の rename や format も変更先ファイル最大 5 件に対して同様のルール・診断フィードバックを行います。 | 言語ごとの初回編集時のみサーバー起動コストが発生します。`agy` は 1.5.22 からツール結果をフックへ渡すため、それ以前のバージョンでは rename/format に渡された単一ファイルのみ検査します。チェッカーと言語サーバーは外部依存です。`OMO_AGY_EDIT_DIAGNOSTICS=0` で自動診断を無効化できますが、オンデマンド MCP 診断は引き続き利用可能です。 |
| MCP | プラグインは `omo_lsp`、`omo_git_bash`、`omo_context7`、`omo_grep_app` を宣言し、ランタイムファイルとライセンスを同梱します。LSP プロジェクト設定は `.omo/lsp-client.json`（ワークスペース内に収まる場合は `.codex/lsp-client.json` にフォールバック）、ユーザー設定は `~/.gemini/config/lsp-client.json`（`~/.omo/lsp-client.json`、`~/.codex/lsp-client.json` にフォールバック）を使用します。`agy` はプラグインディレクトリで MCP サーバーを起動するため、LSP サーバーは `agy` に MCP ルートを問い合わせ、ワークスペースルート基準でパスとプロジェクト設定を解決します。デーモンディレクトリが長い POSIX 環境では、LSP クライアントとデーモンが稼働中オーナーのソケットを再利用するか、実行ごとの `TMPDIR` ではなく `/tmp` 配下にフォールバックソケットを配置します。 | Git Bash コマンド実行はネイティブ Windows 専用機能です。リモート MCP にはネットワークとサービスの稼働が必要です。`agy` は MCP 権限ポリシーを強制するため、ヘッドレス `-p` 実行では呼び出す各 MCP ツールに対して許可ルール（例: `mcp(omo_lsp/diagnostics)`）が必要です。 |
| チーム・証跡・継続実行 | 実際の子セッションとメッセージは Antigravity が管理します。ワークスペースローカルのジャーナルに計画ダイジェスト、タスク遷移、証跡を保持します。`ulw-execute` は未完了のアップストリーム `.omo/boulder.json` 作業の取り込み（`import-boulder`）や実行結果の書き戻し（`--sync-boulder`）に対応し、ロック直列化されたアトミック書き込みによって破損・競合バインディングを拒否します。`SessionStart` は未完了の Boulder 作業も通知します。チームヘルパーはロール割り当てとセッション紐付けを管理します。明示指定された `/omo:ulw-loop <run-id>` または `/omo:ulw-execute <run-id>` に実行可能タスクが残っている場合、アイドル時に `Stop` 継続を 1 回行えます。起動時には未完了の実行も報告します。 | キャンセルされたターンやブロックされた実行は停止します。プロセス終了後の復旧にはアクティブセッションが必要です。実行者の検証はエージェントゲートと証跡台帳が担い、`agy` は Codex の `SubagentStop` フックを公開しません。 |
| ゴール・予算・スレッドタイトル・テレメトリ | ゴールは永続的な計画として表現されます。モデル予算と会話タイトルは `agy` が管理します。`OMO_AGY_LOCAL_METRICS=1` は、アップストリーム `omo.jsonc` で無効化（`telemetry.enabled: false`）されていない限り、`PLUGIN_DATA` にローカルセッションの日付/モデル記録を書き出します。 | Codex のゴール予算インターセプトやスレッドタイトル API はなく、アップストリームの分析サービスへの送信も行いません。 |
| 入力補完 | 公開スキル名は `agy` ネイティブのスラッシュコマンドメニューに表示されます。 | 専用のターミナルクライアントや汎用的な次プロンプトゴーストテキストはインストールしません。 |

Google は利用可能な [プラグインコンポーネント](https://antigravity.google/docs/build-plugins)、[フックイベント](https://antigravity.google/docs/hooks)、[サブエージェント機能](https://antigravity.google/docs/subagents)、[権限チェック](https://antigravity.google/docs/cli-permissions) を文書化しています。機能マッピングは Codex 設定・エージェント TOML・会話データベースとのバイナリ互換性を意味しません。

## 検証済み項目

- **ディスカバリー:** 厳格パッケージ検証、未ログインの新規プロファイルへの通常インストール、有効プラグイン一覧、メインエージェント検出、ログイン状態での `/skills` 列挙を確認。パッケージは 35 スキル、20 エージェント、2 フックグループ、4 MCP サーバー、1 ネイティブルールを公開します。
- **エージェント実行:** `omo-lead` が `omo-explorer` を呼び出し、一時ファイルのキャッシュ数を 8 から 17 に変更し、`omo-reviewer` を呼び出してファイル内容と双方の委任を確認しました。現在の `scripts/test-live.sh` フィクスチャでは `explore` と `omo-native-code-reviewer` および隔離された `review-token.txt` の受け渡しも検証しています（`--direct` ではサブエージェント呼び出し 0 回を検証）。
- **全ロール登録:** リードが複数回の小規模実行を通じて 12 種類の `agy` ヘルパーサブエージェントすべてを実際に起動し、各子トランスクリプトでネイティブファイル読み込みと期待識別子を確認しました。リードを `gemini-pro-orchestrator-neon` に明示指定した実行でも explorer と reviewer の双方が結果を返しました。これはディスパッチ・ツールアクセス・応答返却を検証するものであり、各専門ロールが担い得る全タスクを保証するものではありません。
- **MCP ルーティング:** サインイン済み `agy` セッションで Linux Git Bash 診断がプラットフォーム状態を返し、Context7 が公式 React ドキュメント ID を解決し、grep.app が公開ソースクエリに対して正常な空結果を返しました。ネイティブ Windows シェル実行は未検証です。
- **言語ツール:** 実 `agy` ターンで C ソースに対し `omo_lsp/diagnostics` を呼び出し、1:24 の `missing_ledger` 未宣言識別子エラーを `clang` から受信しました。シェルコマンド実行は不要でした。
- **ワークフロー状態:** 独立プロセスで並列タスク遷移、ブロック済み完了拒否、リトライ、復元、破損履歴、計画変更、チーム名簿バインディング、ソース引用検証を実施しました。
- **アップストリーム相互運用およびランタイム回帰テスト:** `scripts/upstream-integration.test.mjs` およびフック/ワークフロースイートで、`omo.jsonc` パースと `[native]` 優先順位、`.omo/boulder.json` 取り込み/`--sync-boulder`/ロック直列化/破損・競合バインディング拒否、`TMPDIR` 跨ぎの POSIX `/tmp` LSP ソケットフォールバック、`.codex` シンボリックリンク逸脱ガード、`MultiEdit` コメント検査、`verify-lsp` デーモンディレクトリ優先順位、T3 Code Antigravity ACP セッション自動検出を検証しました。
- **スキルヘルパー:** 文字列とコメントが併存する呼び出しへの AST プレビュー/適用、デバッガーブレークポイント、Git 履歴、公開読み取り専用 GitHub リクエスト、ローカルセッション検索、DuckDB・Polars 集計、Chromium 操作および 2 サイズのライト/ダーク画面証跡キャプチャを実行しました。
- **インストールとライフサイクル:** `doctor` が正常・無効化・不一致のインストール状態を判別しました。使い捨て Git リモートで fast-forward 更新、dirty チェックアウト拒否、分岐（divergence）拒否を検証しました。フックテストでは通常プロンプト、英語・韓国語の単なる言及マスク、読み込み後のスコープ付きルール適用、会話間分離、継続ガード、オプトインのローカルメトリクスを確認しました。
- **検証の限界:** 代表実行は検証済み経路に対する証跡です。カタログ検出とランタイム検証は異なる性質を確認しており、すべての言語サーバー・ブラウザログイン・アカウント種別・OS・リモート書き込み・長時間の本番リサーチ/リリースワークフロー全体を実行したわけではありません。

## Senpi エンジンの境界

デフォルトのスキルカタログはアップストリームの複数サーフェスの 1 つに過ぎません。ある機能を記述したスキルが存在しても、アップストリームのアカウント・デバイス・サービスへのアクセス権が付与されるわけではありません。

- **ワークフローとチーム。** `mass-ulw` スキルにはアップストリームの DAG コンパイラと、ローカルのチェックポイント・依存関係・リトライを扱う `agy` 側ドライバーが含まれます。`agy` での委任と証跡記録は明示的です。Senpi の常駐スケジューラー、RPC ワーカー、プロセス復旧は別個のネイティブサービスです。[アップストリーム DAG](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-senpi/src/components/task/dag-tool.ts)
- **メモリとモデルルーティング。** Senpi の Kibitzer は独自モデル、イベント配線、git ベースのメモリストアを持つ常駐メモリ子プロセスです。`agy` はそのコンポーネントや Senpi プロバイダーレジストリを提供しません。本プラグインはアカウント認証情報を取り込まず、隠れたメモリモデルも起動しません。ホストのモデルティアは厳密なアップストリームプロバイダーゲートを満たしません。[Kibitzer](https://github.com/code-yeongyu/oh-my-openagent/tree/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-senpi/src/components/memory/kibitzer) · [モデルゲート](upstream-agents.md)
- **デバイスリレーとコンピュータ操作。** `omo-relay` スキルはネイティブ SDK 契約とローカルトランスクリプト経路を含みます。実際のデバイス操作やアカウント・セッション間転送には認可された接続ホストと稼働中サービスが必要であり、ローカルフィクスチャはリモート接続性を証明しません。[リレーソース](https://github.com/code-yeongyu/oh-my-openagent/tree/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-senpi/skills/omo-relay)
- **条件付き X 検索。** 公式 Senpi はこれをデフォルトの 28 件レジストリ外でステージングし、認証情報付きツールにバインドしています。本 `agy` プラグインには X 認証連携は含まれていません。[条件付きステージング](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-senpi/plugin/scripts/stage-x-search-skill.mjs)
