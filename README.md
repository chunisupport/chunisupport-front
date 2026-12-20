# ChuniSupport Frontend

ChuniSupport のフロントエンドアプリケーションです。  
Solid.js + Rsbuild をベースに、CHUNITHM プレイデータの閲覧・管理機能を提供します。

起動時の API 状態確認は最大10秒待ち、応答がなければ再試行できる接続エラー画面を表示します。

## 主な機能

- 認証（Google・X でのログイン / 新規登録。詳細は [ログイン方法](docs/authentication.md)）
- ユーザページ（プレイヤー情報、リザルト、統計）
- スコア登録（保存に成功したら履歴を置き換えて最新更新画面へ移り、そこで結果を表示する。再読み込みや戻る操作で再送しない。登録直後・更新履歴の画像は、対象の楽曲・コース情報が揃ってから生成し、取得失敗時は画像プレビューから再試行）
- 楽曲一覧・楽曲詳細（通常 / WORLD'S END）
- 目標管理
- ツール一覧（計算機 / 分析・比較 / データ閲覧 / 選曲）
- 設定画面
- 管理者画面（ユーザ管理 / 楽曲管理 / コース管理 / メンテナンス管理 / バージョン管理 / バッチ管理）
  - 楽曲バッチの運用設定では、取得先が設定済みの任意データソースを一覧から有効・無効に切り替えられます。追加楽曲は、取得先が未設定でも無効にできます。切り替えは保存後、次回のバッチ実行から反映されます。

実際のルーティングは `src/App.tsx` を参照してください。

## 技術スタック

- Solid.js
- Rsbuild
- TypeScript
- Tailwind CSS
- Kobalte（UI）
- Lucide（アイコン）
- Firebase
- Biome（Lint / Format）

## 必要要件

- Node.js 24 以上
- pnpm

## セットアップ

```bash
pnpm install
```

`.env.example` を参考に、ローカルの `.env` に公開環境変数を設定してください。既存の `.env` にも次の必須設定を追加してください。

```dotenv
PUBLIC_APP_ENV=develop
```

`PUBLIC_APP_ENV` は feature-flag の運用環境で、`develop` / `staging` / `production` のいずれかを指定します。未設定・不正値の場合は `pnpm dev` / `pnpm start` / `pnpm build` が失敗します。デプロイ先ごとに明示的に設定し、環境別にビルドしてください。ホスティング側の各環境にもマージ前に設定が必要です。詳細は [feature-flag](docs/feature-flag.md) を参照してください。

## 開発コマンド

```bash
# 開発サーバー起動
pnpm dev

# 本番ビルド
pnpm build

# ビルド結果のプレビュー
pnpm preview

# Lint + Format（自動修正あり）
pnpm check

# CI 用チェック（自動修正なし）
pnpm check:ci

# 型チェック
pnpm typecheck

# 品質チェック一括実行
pnpm verify

# 単体テスト
pnpm test:unit
```

## ディレクトリ構成（抜粋）

```text
src/
  api/          # API 呼び出し
  components/   # 共通 UI コンポーネント
  hooks/        # カスタムフック
  pages/        # 画面
  stores/       # 状態管理
  usecases/     # ユースケース層
  utils/        # 純粋関数・ユーティリティ
```

## 品質チェック

変更時は次のコマンドを実行してください。

```bash
pnpm verify
```

個別に確認する場合は次のコマンドを実行してください。

```bash
pnpm check:ci
pnpm typecheck
pnpm build
pnpm test:unit
```

## OSSライセンス

本プロジェクトで使用しているサードパーティ製ソフトウェアのライセンス情報は、
リポジトリルートの `THIRD-PARTY-NOTICES.txt` に集約されています。
依存関係を更新した場合は必ず `pnpm licenses:generate` を実行し、
ファイルを更新した上でコミットしてください。CI の `pnpm licenses:check` は、ファイルを書き換えずに生成結果と比較します。

## 関連資料

- Rsbuild Documentation: https://rsbuild.rs/
- Rspack Documentation: https://rspack.rs/
- API 管理リポジトリ: https://github.com/chunisupport/chunisupport-api
- API 仕様書（develop）: https://github.com/chunisupport/chunisupport-api/blob/develop/docs/API.md
