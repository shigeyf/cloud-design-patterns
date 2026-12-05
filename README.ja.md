# Cloud Design Patterns Lab

[English](README.md)

クラウドデザインパターンの挙動と、Azure での構成例を学べる Web アプリです。共通画面と下記のレジリエンス系6デモは日英両対応で、ほかのデモは現在日本語のみです。ブラウザー内で実行され、Azure のアカウントやバックエンドは不要です。

トップページには**レジリエンス系6件**だけを、開閉できるひとつのグループで表示します。日英どちらの表示でも、英語名のアルファベット順に並びます。日本語・英語の名前で検索すると、グループが開いて該当するカードに絞り込まれます。全45パターンは引き続き収録しており、一覧に表示されないデモも既存の直リンクで開けます。

操作はパターンに合わせて、ステップ再生または負荷・障害・構成の切り替えを利用します。各ページにパターンの解説、操作結果、Azure サービスの構成例、注意点、公式資料を掲載しています。

トップページのレジリエンス一覧から選ぶか、次の直リンクで開けます。

| パス | 比較すること |
| --- | --- |
| `/#/patterns/retry` | 直接呼び出しと、429 の待機指示・503 の試行上限・400 の即時終了を扱うリトライプロキシ |
| `/#/patterns/circuit-breaker` | 呼び出し元からの再試行と遮断時間のカウントダウンを追い、試験リクエストで API の復旧を確認する仕組みを学ぶ |
| `/#/patterns/bulkhead` | レポートと、その1秒後に到着する注文確定を両方式のプールへ送り、経路と待ち時間を比較 |
| `/#/patterns/throttling` | 毎秒の追加送信による未処理要求の蓄積と入口での拒否を比較し、送信を止めて残った処理が減る様子を確認 |
| `/#/patterns/rate-limiting` | 同じ要求を一括送信して再送する場合と、送信前にペースを制御する場合の API 呼び出し回数・429・全件受理時刻を比較 |
| `/#/patterns/queue-based-load-leveling` | 今回と累計の発生リクエスト数を追い、ワーカーでのタイムアウトと、キューでの待ち・入口での拒否を比較 |

レジリエンス系6件の Azure 構成図は日英両対応で、[MS Icons のソース](https://github.com/DanielBradley1/msicons/tree/3d57443ed4445be9465ee2fee6a6ce6fd02cf90c/msicons/public/icons)に掲載されている Azure サービスアイコンを改変せず使用しています。これらの素材には、アプリのライセンスではなく [Microsoft の Azure アイコン利用条件](https://learn.microsoft.com/ja-jp/azure/architecture/icons/#icon-terms)が適用されます。

「設定を適用」を押すと、再生を停止してステップ0に戻ります。「リセット」は適用済みの条件を維持し、「既定値に戻す」はパラメーターを初期値に戻します。

## ローカルで開く

Node.js 20.19 以降の 20 系、または 22.12 以降と npm が必要です。

```sh
cd app
npm ci
npm run dev
```

ターミナルに表示された URL をブラウザーで開きます。パターン詳細には `/#/patterns/queue-based-load-leveling` や `/#/patterns/circuit-breaker` で直接アクセスできます。

起動時は、ブラウザーの優先言語のうち、日本語と英語で最初に一致するものを使います。どちらも設定されていない場合は日本語で表示します。地球アイコンのメニューでは、選択中の言語にチェックマークが付きます。言語を切り替えても、再読み込みするとブラウザーの設定に戻ります。隣の表示モードアイコンを押すと、端末設定 → ライト → ダーク → 端末設定の順に切り替わり、選択が保存されます。

ヘッダーの操作アイコンに並ぶ GitHub アイコンから、このリポジトリを新しいタブで開けます。アイコンは [Simple Icons](https://simpleicons.org/) の GitHub マーク（[CC0](https://creativecommons.org/publicdomain/zero/1.0/)）を使用し、version・star・fork情報は表示しません。

ヘッダーとブラウザータブには [A案：雲の中にフラスコ](app/public/app-icon-cloud-flask.svg) を使います。SVG の favicon を使用しないブラウザー向けに PNG と ICO の代替も用意しています。[B案：雲が立ちのぼるフラスコ](app/public/app-icon-rising-cloud.svg) は代替素材として保存しています。

トップページと全45デモの共通操作部品・カードには [shadcn/ui](https://ui.shadcn.com/) と Tailwind CSS を使用しています。フォームはブラウザー標準の操作を維持し、図とアニメーションには各パターン固有のスタイルを使います。取り込んだコンポーネントは [`app/src/components/ui`](app/src/components/ui)、ライセンスは [`app/SHADCN-LICENSE.md`](app/SHADCN-LICENSE.md) にあります。再試行デモでは左右の比較図で対応するノードと結果カードの寸法をそろえ、幅が狭いときはラベルを読みやすく保つためにフローを縦に並べます。

```sh
npm test
npm run build
npm run preview
```

`app/` で実行した `npm run build` は型チェック後に `app/dist/` を生成し、`npm run preview` は本番ビルドをローカルで配信します。`/#/patterns/retry` で「要求を1回送る」を押すと、呼び出し元が応答を待つ間、429 または 503 の場合にプロキシだけが再試行します。待機中はプロキシ側の仮想時計 `t` が進み、予定時刻に達するとプロキシから再試行の要求が出ます。「リセット」は選択したシナリオと再試行上限を維持します。比較するリクエスト経路が両方とも画面に収まらない場合は、再生時にパターンを適用した側の経路を表示します。端末で動きを減らす設定にしている場合はアニメーションを省略しますが、シミュレーションの結果は変わりません。

リクエストの球が動くレジリエンス系デモでは、再生操作時に必要に応じてフロー図が見える位置へ移動します。端末で「動きを減らす」設定が有効な場合は、アニメーションを省略している理由を画面に表示します。

レート制限デモでは、送信待ち件数がリクエストの動きに合わせて変わります。最初の要求が10件、送信上限が4件で、開始時の429を有効にすると、4件の送信中は6件が待ち、拒否された4件が戻ると送信待ちは10件になります。Azure構成例では、Service Bus が要求を保管し、Functions のワーカーに送信ペース制御と下流 HTTP API の429対応を実装します。Service Bus が下流の Retry-After を自動で適用するわけではありません。

## Azure Static Web Apps へデプロイする

アプリ本体は `app/`、Bicep は `infra/`、Azure Developer CLI の定義はルートの `azure.yaml` にあります。Azure Developer CLI と Azure への認証が必要です。

```sh
azd auth login
azd env new
azd up
```

`azd env new` で入力した環境名とリージョンを使って `infra/main.bicep` をサブスクリプションスコープでデプロイします。既定値ではFree SKUの Azure Static Web Apps とリソースグループを作成し、その後 `app/` をビルドして `app/dist/` をデプロイします。

リソースグループのリージョン（`AZURE_LOCATION`）と Static Web App の対応リージョンは別々に指定できます。例えば RG を Japan East、Static Web App を East Asia にする場合は、`azd up` 前に次を設定します。

```sh
azd env set AZURE_LOCATION japaneast
azd env set AZURE_STATIC_WEB_APP_LOCATION eastasia
```

ローカル利用で `AZURE_STATIC_WEB_APP_LOCATION` が未指定または空文字の場合は、従来どおり `AZURE_LOCATION` を使用します。その場合も Static Web Apps の対応リージョンが必要です。未対応リージョンを別の対応地域に自動変更する処理はありません。

組織用途でStandard SKUを使う場合は、`azd up` 前に次を設定します。

```sh
azd env set AZURE_STATIC_WEB_APP_SKU Standard
```

デプロイ済みのインフラだけを再適用する場合は `azd provision`、アプリだけを再デプロイする場合は `azd deploy web` を使います。アプリの直リンクは `/#/patterns/<id>` のハッシュルーティングなので、Static Web Apps側のフォールバック書き換えは必要ありません。

リソース名を明示する場合は、`azd up` 前に次を設定します。未指定のローカル利用では、従来どおり環境名などから自動生成します。

```sh
azd env set AZURE_RESOURCE_GROUP "<resource-group-name>"
azd env set AZURE_STATIC_WEB_APP_NAME "<static-web-app-name>"
```

### GitHub Actions から本番に展開する

CI は `dev` への push と、`dev` / `main` をマージ先とする PR で動きます。Azure 認証なしで、アプリのテスト・型チェック・ビルド、展開前後のチェック用スクリプト、Bicep、ワークフローを検証します。

`.github/scripts/deployment-checks.mjs` は、展開前の設定値検証、プロビジョニング直後の Static Web App が `azd-service-name` タグで検索可能になるまでの待機、展開後の配信確認だけを行います。リソースやアプリの展開自体は AZD が行います。

リソース検索用の認証トークンは、`azd auth token --output json` で JSON 出力を明示し、その `token` フィールドから取得します。AZD の既定出力は JSON ではなくトークン文字列です。出力形式が不正、またはトークンがない場合は展開を停止し、解析・検証エラーに取得した内容を含めません。

非公開での CD テストは、`main` を選択した手動実行（`workflow_dispatch`）で行います。非公開の間は `main` への push でも検証までに留め、展開ジョブはスキップします。公開後は `main` への push でも展開でき、手動実行も継続できます。`main` 以外の手動実行では検証・展開を行いません。

展開対象のコミット自体を共通 CI で再検証し、Environment に設定されている保護ルールを通過後、OIDC で認証して `azd provision` を実行し、タグ付き Static Web App が Azure のリソース検索に表示されるまで最大5分待ってから `azd deploy web` を実行します。同じ本番環境への同時展開を防ぎ、進行中の展開は後続 push で強制中断しません。成功時は Job Summary に URL を表示し、そのビルドの HTML・JavaScript・CSS の配信を確認します。PR プレビュー展開は行いません。

**手動実行や公開後の自動展開を始める前に、以下の初期設定を完了してください。** ワークフローの YAML だけでは承認ルールは作成されません。

### 1. GitHub Environment の保護を設定する

非公開のまま、Settings → Environments の既存環境 `azure-prod-cd` を継続使用します。登録済みの Environment Secrets／Variables を Repository 側へ移す必要はありません。公開状態やプラン名だけを理由に、ワークフローで利用を禁止しません。

| 項目 | 非公開でのテスト中 | 公開後 |
| --- | --- | --- |
| Required reviewers | 利用できれば自分1人を設定。利用できなければ未設定で手動実行 | 自分の GitHub アカウント1人を設定 |
| Prevent self-review | 承認機能を使う場合は無効 | 無効。自分がマージした展開も自分で承認できます |
| Allow administrators to bypass configured protection rules | 設定可能なら無効 | 無効 |
| Deployment branches and tags | 利用可能なら Selected branches and tags で Branch の `main` のみ | Selected branches and tags で Branch の `main` のみ |

手動実行は開始判断であり、Required reviewers による承認とは別です。設定済みの保護ルールを手動実行で迂回することはありません。公開後は push による自動展開が有効になるため、公開する前に承認保護を設定するか、公開後に `main` へ push／手動実行する前に必ず設定してください。

承認者は複数人でなくても構いません。Environment 名と AZD 環境名は、ともに `azure-prod-cd` を使います。既定ブランチは `dev` のままで構いません。`main` を PR 経由に制限したい場合は、別途ブランチ保護で CI を必須にしてください。

### 2. 展開用 User-assigned Managed Identity を作成する

事前に Tenant ID、Subscription ID、Identity の配置先リソースグループ名・リージョン・Identity 名を決めます。配置先 RG はアプリ用 RG と別にでき、Identity のリージョンもアプリと同じである必要はありません。Identity をアプリの削除と分離して管理することを推奨します。

初期設定をする人には、Identity・フェデレーション資格情報の作成権限と、サブスクリプションスコープのロール割り当て権限が必要です。例は Owner、または Contributor と Role Based Access Control Administrator / User Access Administrator の組み合わせです。Contributor 単独では他者へのロール割り当てはできません。

以下は所有者の認証済み端末で行う新規作成例です。プレースホルダーを実値に置き換えてください。既存の Identity を使う場合は、先に既存の資格情報と権限を確認します。

```sh
AZURE_TENANT_ID="<tenant-id>"
AZURE_SUBSCRIPTION_ID="<subscription-id>"
IDENTITY_RESOURCE_GROUP="<identity-resource-group>"
IDENTITY_LOCATION="<identity-region>"
IDENTITY_NAME="<managed-identity-name>"

az login --tenant "$AZURE_TENANT_ID"
az account set --subscription "$AZURE_SUBSCRIPTION_ID"
az provider register --namespace Microsoft.ManagedIdentity --wait
az provider register --namespace Microsoft.Web --wait
az group create --name "$IDENTITY_RESOURCE_GROUP" --location "$IDENTITY_LOCATION"
az identity create --name "$IDENTITY_NAME" \
  --resource-group "$IDENTITY_RESOURCE_GROUP" --location "$IDENTITY_LOCATION"

PRINCIPAL_ID="$(az identity show --name "$IDENTITY_NAME" \
  --resource-group "$IDENTITY_RESOURCE_GROUP" --query principalId -o tsv)"

az role assignment create --assignee-object-id "$PRINCIPAL_ID" \
  --assignee-principal-type ServicePrincipal --role Contributor \
  --scope "/subscriptions/$AZURE_SUBSCRIPTION_ID"

az identity federated-credential create \
  --name github-azure-prod-cd \
  --identity-name "$IDENTITY_NAME" \
  --resource-group "$IDENTITY_RESOURCE_GROUP" \
  --issuer "https://token.actions.githubusercontent.com" \
  --subject "repo:shigeyf@6917167/cloud-design-patterns@1482413397:environment:azure-prod-cd" \
  --audiences "api://AzureADTokenExchange"

az identity show --name "$IDENTITY_NAME" \
  --resource-group "$IDENTITY_RESOURCE_GROUP" \
  --query '{clientId:clientId,tenantId:tenantId,principalId:principalId,id:id}'
```

展開用 Identity には、現行のサブスクリプションスコープ Bicep に合わせて、**サブスクリプション全体の Contributor** を付与します。他の RG のリソースも変更できる強い権限です。展開用 Identity 自体に Owner やロール割り当て権限は不要です。

このリポジトリの OIDC Subject は **immutable 形式**です。ポータルが自動生成する名前のみの旧形式をそのまま使わず、上の Subject を指定してください。設定確認には次を利用できます。別のリポジトリへのコピー、リネーム、移管、OIDC 設定変更時は Subject を再確認します。

```sh
gh api repos/shigeyf/cloud-design-patterns/actions/oidc/customization/sub
```

既定形式では、返される `sub_claim_prefix` に `:environment:azure-prod-cd` を追加した文字列が Subject です。Issuer は `https://token.actions.githubusercontent.com`、Audience は `api://AzureADTokenExchange` です。Subject は環境に紐づき、ブランチは含まれないため、Environment 側の `main` 制限も必須です。

### 3. Environment Secrets／Variables を登録する

Settings → Environments → `azure-prod-cd` に、次の **Secrets 3項目・Variables 6項目**を登録します。既にこの区分で登録済みなら移動・再登録は不要です。任意のカスタムドメインを除きすべて必須で、欠落や空白、不正な名前は CD でエラーになります。ワークフローは Secrets を `secrets.*`、Variables を `vars.*` から取得します。値自体はログへ表示しません。

| 名前 | 保存先 | 値 |
| --- | --- | --- |
| `AZURE_TENANT_ID` | Environment secrets | 対象の Entra Tenant ID |
| `AZURE_SUBSCRIPTION_ID` | Environment secrets | 対象の Azure Subscription ID |
| `AZURE_CLIENT_ID` | Environment secrets | 上で作成した Identity の `clientId`。`principalId` ではありません |
| `AZURE_ENV_NAME` | Environment variables | `azure-prod-cd` |
| `AZURE_LOCATION` | Environment variables | リソースグループ／AZD のリージョン識別子。例: `japaneast` |
| `AZURE_STATIC_WEB_APP_LOCATION` | Environment variables | Static Web Apps が対応するリージョン識別子。例: `eastasia` |
| `AZURE_RESOURCE_GROUP` | Environment variables | 別途指定するアプリ用リソースグループ名（1〜90文字） |
| `AZURE_STATIC_WEB_APP_NAME` | Environment variables | 別途指定する Azure 上のアプリ名（英数字・ハイフン・アンダースコア、1〜40文字） |
| `AZURE_STATIC_WEB_APP_SKU` | Environment variables | 個人公開用は `Free`。SLA が必要な場合は有料の `Standard` |
| `AZURE_STATIC_WEB_APP_CUSTOM_DOMAIN` | Environment variables（任意） | 3ラベル以上の小文字のサブドメイン。例: `patterns.labs.azurecloud.dev`。未設定ならカスタムドメインは設定しません |

カスタムドメインだけは任意です。設定すると `azd provision` が CNAME 検証で Static Web App に追加するため、事前に、そのドメインの公開 CNAME がアプリの既定ホスト名（`*.azurestaticapps.net`）を指している必要があります。Static Web App を再作成するとホスト名が変わるため、先に CNAME を更新してください。apex ドメインと DNS レコードの管理は対象外です。ローカルでは `azd env set AZURE_STATIC_WEB_APP_CUSTOM_DOMAIN "<domain>"` で設定します。

アプリ名は Azure のリソース名です。`azure.yaml.name` や画面タイトルを変更する設定ではありません。RG 名は英数字などの文字・数字、`_`、`-`、`.`、`(`、`)` を使用でき、末尾を `.` にできません。

`AZURE_LOCATION` と `AZURE_STATIC_WEB_APP_LOCATION` は異なっていて構いません。本番 CD は両方の明示指定が必要で、SWA 専用リージョンが未設定でも RG のリージョンには戻しません。展開前チェックはリージョン識別子の形式を検証するだけで、サービスの対応地域や利用可否を保証しません。SWA の対応リージョンと対象サブスクリプションのポリシー、クォータを確認して指定してください。

```sh
az provider show --namespace Microsoft.Web \
  --query "resourceTypes[?resourceType=='staticSites'].locations | [0]" --output table
```

静的コンテンツはグローバル配信されます。リージョン指定は日本だけに配信・保存する保証ではありません。Free には SLA がありません。

指定した RG は Bicep が作成・更新します。既存 RG も参照のみにはならず、場所やタグの管理に影響するため、専用 RG を推奨します。通常の再実行では環境名・RG 名・アプリ名・リージョンを固定してください。変更すると別リソースが作られたり、既存リソースとの関連付けが変わったりします。

`AZURE_STATIC_WEB_APP_LOCATION` を変えても既存アプリは自動移行されません。配置済みアプリのリージョンを変える場合は、別リソースへの再展開などの移行手順を確認してください。解決済みの SWA リージョンは同名の Bicep 出力として AZD 環境に保存されます。

クライアントシークレット、`AZURE_CREDENTIALS`、PAT、事前登録する Static Web Apps Deployment Token は不要です。AZD が OIDC で認証し、Deployment Token を実行時に取得します。アプリ用の実行 ID、DB、ACR、Key Vault、独自ドメインも現行構成では不要です。`.azure/` やトークンをコミット・成果物公開しないでください。

### 4. 初回展開と失敗時の確認

手動実行には、`workflow_dispatch` を含むワークフロー定義が既定ブランチ `dev` に存在し、実行対象の `main` にもワークフローとアプリの変更が反映されている必要があります。設定とレビュー後に所有者が反映してください。ここでの手順は、自動的なマージや展開を行うものではありません。

Actions → Azure production CD → Run workflow で Branch に **`main`** を選び、対象コミットを確認して実行します。共通 CI が成功し、保護ルールがある場合は承認等を通過後に Azure 認証・展開が始まります。必要なら次でも起動できます。

```sh
gh workflow run azure-prod-cd.yml --repo shigeyf/cloud-design-patterns --ref main
```

公開後は `main` への push でも同じ CI と Environment 保護を経て展開します。レビュー承認を設定している場合、承認前は Azure 認証もインフラ変更も行いません。

失敗時は Validate deployment commit、Validate production settings、Sign in、Provision、Deploy、配信確認の順に該当ログを確認します。認証失敗では Subject・Audience、Client ID と Principal ID の取り違え、RBAC スコープ、資格情報や権限の反映待ちを確認します。ログへ生の OIDC トークンや Deployment Token を出さないでください。原因を直して同じ設定で失敗ジョブを再実行するか、修正コミットをマージします。

CI/CD は Node.js `24.23.0`、AZD `1.40.1`、Bicep `0.49.2`、actionlint `1.7.12` を使用し、GitHub Actions はコミット SHA で固定しています。AZD `1.40.1` には SWA の本番スロット指定の修正が含まれます。ただし、この AZD は内部で SWA CLI の `@latest` を実行するため、**SWA CLI とその内部依存まで完全に固定された構成ではありません**。更新時は本番スロットへの展開と配信確認を行ってください。

Environment 保護の仕様は [GitHub の説明](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)、Subject は [OIDC reference](https://docs.github.com/en/actions/reference/security/oidc)、Identity は [Microsoft Learn](https://learn.microsoft.com/en-us/entra/workload-id/workload-identity-federation-create-trust-user-assigned-managed-identity) を参照してください。

## パターンを追加する

サーキットブレーカーの `app/src/patterns/circuit-breaker/` を例に、次の手順で追加できます。共通ページ、ルーター、テーマに手を入れる必要はありません。

1. `app/src/patterns/<id>/` を作ります。ID は一覧で重複しない小文字のケバブケースにします。デモ、パターン固有の説明と構成はこのフォルダー内に置きます。
2. 画面が使うモデルを `model.ts` に置き、挙動と境界条件を `model.test.ts` で確認します。ステップ再生では `StepModel<Config, State>` の `initial` と `advance` を実装し、状態に `step` を含めます。前の状態を書き換えず、実時間・DOM・描画から独立させます。
3. ステップ再生には `useSimulation` と `PlaybackControls`、整数の設定には `SettingsForm` を使えます。日英対応では `language` プロパティに応じて表示文言を切り替え、共通の操作部品にも渡します。モデルの計算は言語に依存させません。
4. `index.ts` で `Pattern` の定義を公開します。デモ、タイトル、学習目標、Azure 構成、注意点、公式資料を記述し、英語のコンテンツは `english` に追加します。`app/src/patterns/index.ts` の一覧に1件登録します。

カタログに追加するときは、`catalog.test.ts` の期待値も更新してください。このテストが、安定 ID・英日名・出典・Azure 構成例・段階ごとの件数を検証します。

Azure 構成図は組み合わせの一例です。学習用モデルと Azure サービスの実際の挙動が異なる場合は、その差を設計上の注意に記載します。
