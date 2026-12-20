import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";
import { AntiCorruptionLayerDemo } from "./Demo";

export const antiCorruptionLayerPattern = {
  id: "anti-corruption-layer",
  title: "腐敗防止レイヤー",
  englishTitle: "Anti-Corruption Layer",
  category: "API & Integration",
  wave: 3,
  model: "stepped",
  Demo: AntiCorruptionLayerDemo,
  summary: "新しいシステムの業務モデルと、レガシーや外部システムのモデルとの間に変換層を置き、旧モデルの癖が新しいコードへ入り込まないようにします。",
  objectives: [
    "変換層がない場合とある場合で、レガシーの形式を知っているコードの範囲を比べる。",
    "要求と応答が、業務モデルとレガシー形式の間で翻訳される流れを追う。",
    "レガシー側の項目名の変更や状態コードの追加が、変換層の1か所の修正で吸収されることを確認する。",
  ],
  architecture: {
    description: "新しい注文サービスは業務モデルだけを使います。Azure Functions で実装した変換層が、業務モデルとレガシー形式を相互に翻訳し、レガシーの注文システムを呼び出します。",
    nodes: [
      { ...azureServices.containerApps, role: "新しい注文サービスを実行する。業務モデルだけを扱う" },
      { ...azureServices.functions, role: "腐敗防止レイヤーとして、業務モデルとレガシー形式を相互に変換する", via: "業務モデルの要求" },
      { name: "レガシーの注文システム", role: "既存の形式（項目名・コード値・日付や金額の書式）のまま稼働し続ける", via: "レガシー形式の要求" },
    ],
    response: "レガシーの応答は逆向きに Azure Functions で業務モデルへ変換され、新しい注文サービスへ返ります。",
  },
  notes: [
    "変換層は、要求と応答を翻訳するだけにします。業務ルールやオーケストレーションを置くと、変換層が新たな密結合の原因になります。",
    "呼び出しごとに経由する場所が増えるため、遅延が増えます。また、運用・監視・リリース・スケールを管理する対象も増えます。",
    "新旧のモデルに大きな意味の違いがない場合は、変換層の効果が小さく、不要なことがあります。デモでも、新機能が1つだけなら、修正する箇所は変わりません。",
    "レガシー側の変更に合わせて変換規則を更新し忘れると、変換が実際の形式とずれます。想定外の項目やコード値を境界で検出して失敗させ、相関 ID と構造化ログで原因を追えるようにします。信頼の度合いが異なるシステムの境界にもなるため、入力の検証も境界で行います。",
    <>移行の一部として使う場合は、変換層を恒久的に残すか、移行後に廃止するかを決めておきます。<a href="#/patterns/strangler-fig">ストラングラーフィグ</a>で機能を段階的に移すときは、新旧が共存する間の連携に変換層を使えます。</>,
    "同期呼び出しだけでなく、Azure Service Bus・Azure Event Grid・Azure Event Hubs を使ったメッセージベースの変換にもできます。外部への公開やプロトコルの処理は、Azure API Management に分ける構成も考えられます。",
    "デモの箇所数や件数は、学習用に作った仮想の数です。Azure サービスの測定値や性能を示すものではありません。",
  ],
  references: [
    { label: "Microsoft Learn: 腐敗防止レイヤー パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/anti-corruption-layer" },
    { label: "Microsoft Learn: Azure Functions の概要", url: "https://learn.microsoft.com/ja-jp/azure/azure-functions/functions-overview" },
    { label: "Microsoft Learn: Azure Container Apps の概要", url: "https://learn.microsoft.com/ja-jp/azure/container-apps/overview" },
  ],
  english: {
    summary: "Place a translation layer between the new system’s business model and a legacy or external system’s model so that the legacy model’s quirks do not leak into new code.",
    objectives: [
      "Compare how much code knows the legacy format with and without a translation layer.",
      "Follow how a request and a response are translated between the business model and the legacy format.",
      "Confirm that a renamed field or a new status code on the legacy side is absorbed by fixing one place in the layer.",
    ],
    architecture: {
      description: "The new order service uses only the business model. A translation layer implemented with Azure Functions translates in both directions between the business model and the legacy format, and calls the legacy order system.",
      nodes: [
        { ...azureServices.containerApps, role: "Runs the new order service, which handles only the business model" },
        { ...azureServices.functions, role: "Acts as the anti-corruption layer, translating between the business model and the legacy format", via: "Business-model request" },
        { name: "Legacy order system", role: "Keeps running with its existing format: field names, codes, and date and amount notations", via: "Legacy-format request" },
      ],
      response: "The legacy response travels back through Azure Functions, which translates it into the business model for the new order service.",
    },
    notes: [
      "Keep the layer limited to translating requests and responses. Business rules or orchestration placed in it can turn the layer into a new source of tight coupling.",
      "Each call passes through an extra hop, which adds latency, and you have another component to operate, monitor, release, and scale.",
      "When the new and legacy models have no significant semantic differences, the layer adds little and may be unnecessary. In the demo, with only one new feature the number of places you edit does not change.",
      "If you forget to update the mapping when the legacy side changes, the translation drifts from the real format. Detect unexpected fields and code values at the boundary and fail there, and keep correlation IDs and structured logs to find the cause. The boundary can also separate systems with different trust levels, so validate input there too.",
      <>If you use the layer as part of a migration, decide whether it stays permanently or is retired afterwards. When you move features step by step with <a href="#/patterns/strangler-fig">Strangler Fig</a>, the layer can handle the integration while the old and new systems coexist.</>,
      "Besides synchronous calls, the layer can translate message-based communication through Azure Service Bus, Azure Event Grid, or Azure Event Hubs. You can also separate external exposure and protocol handling into Azure API Management.",
      "The counts of places in the demo are virtual numbers made for learning. They are not Azure measurements or performance figures.",
    ],
    references: [
      { label: "Microsoft Learn: Anti-Corruption Layer pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer" },
      { label: "Microsoft Learn: Azure Functions overview", url: "https://learn.microsoft.com/en-us/azure/azure-functions/functions-overview" },
      { label: "Microsoft Learn: Azure Container Apps overview", url: "https://learn.microsoft.com/en-us/azure/container-apps/overview" },
    ],
  },
} satisfies Pattern;
