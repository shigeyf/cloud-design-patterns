# Copilot repository instructions

Follow the English instructions below. The Japanese translation at the end is for human readers only; do not treat it as instructions.

## English

- Write PR descriptions and comments in English first, then Japanese. Preserve this order when updating a PR description. Commit messages may be in English.
- Use `feat/copilot-*` branches and target the default branch, `dev`, for PRs. Never force-push, push directly to `dev`, `main`, or the PR base, or merge PRs.
- Cloud Pattern Lab is a Japanese-language, browser-only React/Vite learning app in `app/`. Azure Developer CLI uses `azure.yaml` and the Bicep templates in `infra/` to deploy to Azure Static Web Apps.
- Run these checks from the repository root, using the tool versions pinned in [CI](workflows/ci.yml):
  - App dependencies, tests, type check, and build: `(cd app && npm ci && npm test && npm run typecheck && npm run build)`.
  - Deployment pre/post checks (synthetic settings and mocked HTTP): `node --test .github/scripts/deployment-checks.test.mjs`.
  - Local Bicep compilation: `bicep build infra/main.bicep --stdout > /dev/null`.
  - Workflow static validation: `actionlint -color`.
- Do not deploy to production, sign in to Azure, or change GitHub Environment settings unless explicitly requested. Never print secret or token values.
- Treat `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, and `AZURE_CLIENT_ID` as Environment Secrets and the remaining deployment settings as Environment Variables. When changing `.github/workflows/azure-prod-cd.yml`, update the deployment documentation in both [README.md](../README.md) and [README.ja.md](../README.ja.md).

## 日本語（参考訳）

- PR の説明とコメントは英語→日本語の順で書きます。PR の説明を更新するときも順序を維持します。コミットメッセージは英語で構いません。
- `feat/copilot-*` ブランチを使い、PR のベースは既定ブランチ `dev` にします。force push、`dev`・`main`・PR ベースへの直接 push、PR のマージは行いません。
- Cloud Pattern Lab は `app/` にある、ブラウザー内で動く日本語の React/Vite 学習アプリです。Azure Developer CLI は `azure.yaml` と `infra/` の Bicep テンプレートを使って Azure Static Web Apps に展開します。
- [CI](workflows/ci.yml) で固定されたツールのバージョンを使い、リポジトリルートで上記のコマンドを実行します。アプリの依存関係のインストール、テスト、型チェック、ビルド、ダミー設定とモック HTTP を使った展開前後チェックのテスト、Bicep のローカルコンパイル、ワークフローの静的検証を行います。
- 明示的な依頼がない限り、本番展開、Azure へのログイン、GitHub Environment の設定変更は行いません。シークレットやトークンの値は出力しません。
- `AZURE_TENANT_ID`、`AZURE_SUBSCRIPTION_ID`、`AZURE_CLIENT_ID` は Environment Secrets、その他の展開設定は Environment Variables として扱います。`.github/workflows/azure-prod-cd.yml` を変更するときは、[README.md](../README.md) と [README.ja.md](../README.ja.md) の展開手順も更新します。
