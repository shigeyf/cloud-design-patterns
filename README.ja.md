# Cloud Pattern Lab

[English](README.md)

クラウドデザインパターンの挙動と、Azure での構成例を学べる日本語の Web アプリです。デモはブラウザー内で実行され、Azure のアカウントやバックエンドは不要です。

現在は **45パターン**を収録しています。Microsoft Learn の Cloud Design Patterns 44件に、関連パターンの Transactional Outbox を加えた構成です。一覧から英語・日本語の名称で検索し、分野を絞って開けます。

操作はパターンに合わせて、ステップ再生または負荷・障害・構成の切り替えを利用します。各ページにパターンの解説、操作結果、Azure サービスの構成例、注意点、公式資料を掲載しています。

実装済みの代表例は、キューによる負荷平準化とサーキットブレーカーです。前者は到着件数・処理能力・キュー容量を、後者は失敗のしきい値・遮断期間・障害の長さを調整できます。

「設定を適用」を押すと、再生を停止してステップ0に戻ります。「リセット」は適用済みの条件を維持し、「既定値に戻す」はパラメーターを初期値に戻します。

## ローカルで開く

Node.js 20.19 以降の 20 系、または 22.12 以降と npm が必要です。

```sh
cd app
npm ci
npm run dev
```

ターミナルに表示された URL をブラウザーで開きます。パターン詳細には `/#/patterns/queue-based-load-leveling` や `/#/patterns/circuit-breaker` で直接アクセスできます。

```sh
npm test
npm run build
npm run preview
```

`app/` で実行した `npm run build` は型チェック後に `app/dist/` を生成し、`npm run preview` は本番ビルドをローカルで配信します。ファイルを直接開きたい場合は、既存の [単体 HTML デモ](samples/queue-based-load-leveling/index.html) を使ってください。React 版は `index.html` をダブルクリックするのではなく、上のコマンドで起動します。

## Azure Static Web Apps へデプロイする

アプリ本体は `app/`、Bicep は `infra/`、Azure Developer CLI の定義はルートの `azure.yaml` にあります。Azure Developer CLI と Azure への認証が必要です。

```sh
azd auth login
azd env new
azd up
```

`azd env new` で入力した環境名とリージョンを使って `infra/main.bicep` をサブスクリプションスコープでデプロイします。既定値ではFree SKUの Azure Static Web Apps とリソースグループを作成し、その後 `app/` をビルドして `app/dist/` をデプロイします。

組織用途でStandard SKUを使う場合は、`azd up` 前に次を設定します。

```sh
azd env set AZURE_STATIC_WEB_APP_SKU Standard
```

デプロイ済みのインフラだけを再適用する場合は `azd provision`、アプリだけを再デプロイする場合は `azd deploy web` を使います。アプリの直リンクは `/#/patterns/<id>` のハッシュルーティングなので、Static Web Apps側のフォールバック書き換えは必要ありません。

## パターンを追加する

サーキットブレーカーの `app/src/patterns/circuit-breaker/` を例に、次の手順で追加できます。共通ページ、ルーター、テーマに手を入れる必要はありません。

1. `app/src/patterns/<id>/` を作ります。ID は一覧で重複しない小文字のケバブケースにします。デモ、パターン固有の説明と構成はこのフォルダー内に置きます。
2. ステップ再生なら `model.ts` に `StepModel<Config, State>` の `initial` と `advance` を実装します。状態に `step` を含め、更新は前の状態を書き換えず、時刻・DOM・描画から独立させます。構成比較なら `Demo.tsx` 内で、入力値から前後比較を返すモデルを定義します。挙動と境界条件を `model.test.ts` で確認します。
3. `Demo.tsx` を作成します。`useSimulation` と `PlaybackControls` を使うステップ型、または共通の表示枠 `ConceptDemo` とパターン固有のモデルを使う構成比較型のどちらかを選びます。共通化するのは表示部品に限り、計算と観察項目はパターンのフォルダーに置きます。整数の設定には `SettingsForm` を利用できます。
4. `index.ts` で `Pattern` 型の定義を公開します。デモ、タイトル、学習目標、Azure 構成のサービスと通信、注意点、公式資料を記述し、`app/src/patterns/index.ts` の一覧に1件登録します。

新規の網羅対象を追加するときは、`catalog.test.ts` の公式参照リストと収録件数も更新してください。このテストが、安定ID・英日名・出典・Azure構成例・段階ごとの件数を検証します。

Azure 構成図は組み合わせの一例です。学習用モデルと Azure サービスの実際の挙動が異なる場合は、その差を設計上の注意に記載します。
