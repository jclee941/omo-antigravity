# Antigravity 上の OmO Native エージェント

[English](../upstream-agents.md) | [한국어](../ko/upstream-agents.md) | **日本語** | [简体中文](../zh-cn/upstream-agents.md)

Senpi タスクレジストリは、4 つのキュレーション済み読み取り専用定義と 3 つの検証定義から 7 つの名前付きサブエージェントを構築します。Antigravity は各公式名ごとに 1 つの Markdown プロファイルを読み込みます。固定されたレジストリ、定義、リゾルバーがこのマッピングの出典です。[名前一覧](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/senpi-task/src/agents/builtin/names.ts) · [レジストリ構成](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/senpi-task/src/agents/builtin/index.ts)

| 公式名 | AgY ティア | ロールと観測可能な出力 |
| --- | --- | --- |
| `explore` | flash | ローカルファイルと呼び出し元を検索し、構造化されたファイル一覧・回答・次のステップを返します。 |
| `librarian` | flash | 一次公式ドキュメントとバージョン固有のソースパーマリンクを探し、根拠とその限界を返します。 |
| `plan-consultant` | pro | 明示的に依頼された計画の意図と抜け漏れを分析し、プランナー向け指針と実行可能な QA 基準を返します。 |
| `plan-reviewer` | pro | 保存済み計画を 1 件読み込み、参照パス・開始可能性・QA・意図された成果を検証して `OKAY` または `REJECT` を返します。 |
| `omo-native-code-reviewer` | pro | 差分・テスト・証跡を精査し、コードレビュー・推奨事項・ブロッカーを書き出します。 |
| `omo-native-qa-executor` | pro | 実際のサーフェスを操作し、手動 QA マトリクスと証跡参照を書き出します。 |
| `omo-native-gate-reviewer` | pro | 実装・レビュー・QA の成果物をユーザー目標と突き合わせて再確認し、最終ゲート判定を書き出します。 |

4 つのキュレーションプロファイルは `read_file` でファイルを読み込み、`run_command`（`ls`、`find`、`rg`、`grep`）でファイル一覧の取得と検索を行います。`librarian` はホストの Web 検索（`search_web`）も利用できます。Senpi 独自のキュレーションシェルやプロバイダー固有検索ブローカーはこれらのプロファイルでは利用できません。3 つの検証プロファイルはコマンド実行と証跡ファイルの書き込みが可能です。ツールとコマンド権限は `agy` が強制し、レポート専用の書き込み範囲はロール指示によって制限されます。ワークスペースの証跡ディレクトリはリードが指定します。リードが利用できるホストツールや機能から、委任先へ追加の証跡を渡すこともできます。

ソースリゾルバーは旧名称 `omo-senpi-code-reviewer`、`omo-senpi-qa-executor`、`omo-senpi-gate-reviewer` も認識しますが、Antigravity の呼び出し側は対応する `omo-native-*` 名を使用します。[アップストリーム別名リゾルバー](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/senpi-task/src/agents/builtin/legacy-agent-names.ts)

### コマンド権限

`agy` 1.5.22 では、ヘッドレスモード（`agy -p`）で対話的承認を必要とするコマンドは拒否されます。たとえば ripgrep を必要とするプロファイルでは、`settings.json` に `"permissions": {"allow": ["command(rg)"]}` を設定できます。このルールはコマンドのプレフィックスに一致します。シェルアクセス権を持つ読み取り専用エージェントは、ロール指示に従って操作範囲を限定します。

ターミナル制限を明示的に要求するには `--sandbox` を渡してください（例: `agy --sandbox --mode accept-edits -p "…"`）。コマンドの承認は allow ルールで制御します。

### カテゴリとモデルゲート

Senpi カテゴリは実行者を選択し、ドメイン指示を付加します。カテゴリと名前付きサブエージェントでは解決ルールが異なります。すべての組み込みカテゴリは許可されたプロバイダー/モデルのフォールバックが利用可能かを確認し、そのうち 4 つは明示的なモデルゲートも課します。下表の名称はアップストリーム契約を示しており、`agy` のホストモデルセレクターは独自のティアを公開します。[カテゴリ構成と有効性](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/senpi-task/src/category/builtins.ts) · [固定ゲート一覧](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/senpi-task/src/category/resolve-category.test.ts)

| Senpi カテゴリ | アップストリーム利用可能条件 |
| --- | --- |
| `architect` | 許可されたプロバイダーが `claude-fable-5-2` または `claude-fable-5-1` を提供していること。 |
| `ultrabrain`, `deep-high` | 許可されたプロバイダーが厳密モデル `gpt-6.2-astra` を提供していること。 |
| `deep-low` | 許可されたプロバイダーが厳密モデル `gpt-6.2-sol` を提供していること。 |
| `visual-engineering`, `artistry`, `writing`, `quick`, `unspecified-low`, `unspecified-high` | 許可されたプロバイダーがフォールバック段階を少なくとも 1 つ提供していること。追加の厳密モデルゲートはなし。 |

明示的なアップストリームカテゴリ上書きはアップストリームリゾルバーの挙動を変えます。本プラグインは Senpi のプロバイダー設定や認証情報を読み込みません。`pro` のような `agy` ティアではアップストリームの厳密ゲート充足を保証できません。厳密なカテゴリ指定が必要な依頼では、ルーティング機能の不足を報告してください。通常の実装依頼では、リードがスコープに応じて `agy` ワーカーを割り当てて実行者として指定できます。

### AgY ヘルパー

メインエージェントは `omo-lead` です。既存ワークフロー向けに `omo-explorer`、`omo-librarian`、`omo-planner`、`omo-metis`、`omo-momus`、`omo-reviewer`、`omo-qa`、`omo-gate`、`omo-fidelity`、`omo-worker-low`、`omo-worker`、`omo-worker-high` も引き続き利用できます。すべてのサブエージェントプロファイルはカスタマイズを継承するため、ファイルを読み込むエージェントにはプロジェクトルールが届き、ファイルを編集するエージェントにはコメントチェッカーのフィードバックと言語サーバー診断が届きます。いずれのサブエージェントもユーザー MCP サーバーは継承しません。各プロファイルに定められた狭い権限とホスト固有ティアはそのまま維持されます。たとえば互換レビューアー（`omo-reviewer`）は読み取り専用の指摘のみ返す一方、ネイティブコードレビューアー（`omo-native-code-reviewer`）はレポートファイルへの書き出しも行います。

### 生成プロファイルの再現

本チェックアウトから、固定コミットを含むローカルのアップストリームクローンを指定してジェネレーターを実行します。

```sh
node scripts/sync-agents.mjs /path/to/oh-my-openagent --check
agy plugin validate --strict --json .
```

`--check` を省略すると、ジェネレーターは 7 つの公式プロファイルを更新します。固定 SHA の Git オブジェクトから直接読み込み、アップストリームのプロンプト、証跡パス、ツール名（`plan-consultant` の `omo_lsp` 操作を含む）を `agy` 形式へ変換します。ヘルパープロファイルは本プロジェクトで直接保守しています。
