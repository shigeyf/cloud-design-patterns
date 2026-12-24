import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const messagingBridgePattern = {
  id: "messaging-bridge",
  title: "メッセージングブリッジ",
  englishTitle: "Messaging Bridge",
  category: "Asynchronous Processing",
  wave: 2,
  model: "stepped",
  summary: "互いにつなげないメッセージング基盤の間にブリッジを置き、受信して再発行することで橋渡しする方式を、直接つなぐ場合と比べます。",
  objectives: [
    "レガシーブローカー（XML）と Service Bus（JSON）を、直接つないだ場合とブリッジ経由で比べる。",
    "壊れたメッセージや宛先の停止があっても、ブリッジが他のメッセージを止めず、失わないことを確かめる。",
    "ブリッジのクラッシュで重複が起きることを見て、受信側を冪等にする理由を理解する。",
  ],
  loadDemo: () => import("./MessagingBridgeDemo").then(module => module.MessagingBridgeDemo),
  architecture: {
    description: "オンプレミスのブローカーからメッセージを受信し、Service Bus へ再発行するブリッジを Azure Functions で実装します。送信側と受信側のコードは変更しません。",
    nodes: [
      { name: "オンプレミスのブローカー", role: "既存のメッセージング基盤（例: MSMQ や IBM MQ）。XML のメッセージを保持" },
      { ...azureServices.functions, role: "ブリッジ。元のブローカーから受信して変換し、転送に成功してから元のメッセージを完了", via: "メッセージを受信" },
      { ...azureServices.serviceBus, role: "宛先のキューまたはトピック。再発行されたメッセージを保持", via: "変換して転送" },
      { ...azureServices.appService, role: "JSON のメッセージを処理する受信側。重複に備えて冪等に実装", via: "メッセージを受信" },
    ],
    response: "Azure Functions → Azure Service Bus：転送に成功してから元のメッセージを完了します。変換できないメッセージはブリッジ側の隔離先（デッドレター）へ回し、他のメッセージを止めません。",
  },
  notes: [
    <>Microsoft Learn のパターンは、ブリッジがペイロードを変更せずに一方から受信してもう一方へ送る形を説明しています。デモの XML → JSON の変換は、基盤どうしの形式が違う場合の拡張です。変換を入れるとブリッジが両方の形式を知ることになり結合が強まるため、形式の差を一か所に閉じ込める考え方は<a href="#/patterns/anti-corruption-layer">腐敗防止層</a>と共通です。</>,
    "両方の基盤を 1 つに統一できる場合や、一方がもう一方のプロトコルに対応している場合は、ブリッジは不要です。ブリッジは運用とスケールが必要な追加のコンポーネントで、1 回経由する分の遅延も増えます。順序は、ブリッジを設計しない限り保証されません。基盤ごとのメッセージサイズの上限や高度な機能の差も確認します。",
    <>基盤ごとにメッセージサイズの上限が違う場合は<a href="#/patterns/claim-check">クレームチェック</a>で本体を別に置き、ブリッジが詰まったら<a href="#/patterns/competing-consumers">競合コンシューマー</a>でスケールアウトできます。</>,
    "転送に成功してから元のメッセージを完了する at-least-once なので、その間にクラッシュすると重複が起きます。受信側を冪等にするか、Service Bus の重複検出を使います。",
    <>変換できないメッセージ（ポイズンメッセージ）はデッドレターに隔離して、全体を止めないようにします。宛先の障害中に再試行の回数だけで判定すると、正常なメッセージまで誤って隔離しかねないため、障害時は別の再試行方針や<a href="#/patterns/circuit-breaker">サーキットブレーカー</a>を使います。</>,
    "元の基盤が IBM MQ なら、Logic Apps の MQ コネクタでブリッジを作る方法もあります。基盤を移行している間は、処理中のメッセージのためにブリッジを残します。",
    "デモのステップ数・件数は仮想値で、Azure の実測値ではありません。左の「直接つなぐと読めない」は、形式やプロトコルが合わないという前提を示したもので、実際につなげるかは基盤の組み合わせで決まります。",
  ],
  references: [
    { label: "Microsoft Learn: メッセージング ブリッジ パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/messaging-bridge" },
    { label: "Microsoft Learn: Service Bus のデッドレター キュー", url: "https://learn.microsoft.com/ja-jp/azure/service-bus-messaging/service-bus-dead-letter-queues" },
    { label: "Microsoft Learn: Service Bus の重複メッセージ検出", url: "https://learn.microsoft.com/ja-jp/azure/service-bus-messaging/duplicate-detection" },
    { label: "Microsoft Learn: Azure Logic Apps から IBM MQ に接続する", url: "https://learn.microsoft.com/ja-jp/azure/connectors/connectors-create-api-mq" },
    { label: "Microsoft Learn: Azure Functions の Service Bus バインド", url: "https://learn.microsoft.com/ja-jp/azure/azure-functions/functions-bindings-service-bus" },
  ],
  english: {
    summary: "Compare connecting two incompatible messaging systems directly against placing a bridge between them that receives and republishes messages.",
    objectives: [
      "Compare a legacy broker (XML) and Service Bus (JSON) connected directly and through a bridge.",
      "Confirm the bridge keeps moving and does not lose messages when some are malformed or the destination is down.",
      "See that a bridge crash causes duplicates, and why the receiver must be idempotent.",
    ],
    architecture: {
      description: "An Azure Functions app receives messages from the on-premises broker and republishes them to Service Bus. The sender and receiver code stays unchanged.",
      nodes: [
        { name: "On-premises broker", role: "The existing messaging system (for example MSMQ or IBM MQ), holding XML messages" },
        { ...azureServices.functions, role: "The bridge. Receives from the source broker, converts, and completes the source message only after forwarding succeeds", via: "Receive message" },
        { ...azureServices.serviceBus, role: "The destination queue or topic, holding the republished messages", via: "Convert and forward" },
        { ...azureServices.appService, role: "The receiver that processes JSON messages. Implement it idempotently to tolerate duplicates", via: "Receive message" },
      ],
      response: "Azure Functions → Azure Service Bus: the bridge completes the source message only after forwarding succeeds. Messages that cannot be converted go to the bridge's own isolation store (dead letter) so the others keep flowing.",
    },
    notes: [
      <>The Microsoft Learn pattern describes a bridge that receives from one system and sends to the other without changing the payload. The XML → JSON conversion in the demo is an extension for systems whose formats differ. Converting makes the bridge know both formats, which couples it to them; containing format differences in one place is the same idea as the <a href="#/patterns/anti-corruption-layer">Anti-Corruption Layer</a>.</>,
      "You do not need a bridge if you can unify on one messaging system, or if one system can speak the other's protocol. A bridge is an extra component to operate and scale, and it adds the delay of one more hop. Ordering is not guaranteed unless you design for it. Also check differences in message size limits and advanced features between the systems.",
      <>If the systems have different message size limits, use a <a href="#/patterns/claim-check">Claim Check</a> to keep the body elsewhere. If the bridge becomes a bottleneck, scale it out with <a href="#/patterns/competing-consumers">Competing Consumers</a>.</>,
      "Because it completes the source message only after forwarding succeeds, delivery is at-least-once, and a crash in between causes duplicates. Make the receiver idempotent or use Service Bus duplicate detection.",
      <>Isolate messages that cannot be converted (poison messages) in a dead-letter store so they do not stop everything. Judging by retry count alone during a destination outage can wrongly isolate healthy messages, so use a different retry policy or a <a href="#/patterns/circuit-breaker">Circuit Breaker</a> while the destination is failing.</>,
      "If the source is IBM MQ, you can also build the bridge with the Logic Apps MQ connector. While migrating between systems, keep the bridge in place for messages that are still in flight.",
      "Steps and counts in the demo are simulated, not Azure measurements. \"Cannot be read when connected directly\" on the left illustrates mismatched formats or protocols; whether two systems can connect depends on the actual combination.",
    ],
    references: [
      { label: "Microsoft Learn: Messaging Bridge pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/messaging-bridge" },
      { label: "Microsoft Learn: Service Bus dead-letter queues", url: "https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-dead-letter-queues" },
      { label: "Microsoft Learn: Service Bus duplicate detection", url: "https://learn.microsoft.com/en-us/azure/service-bus-messaging/duplicate-detection" },
      { label: "Microsoft Learn: Connect to IBM MQ from Azure Logic Apps", url: "https://learn.microsoft.com/en-us/azure/connectors/connectors-create-api-mq" },
      { label: "Microsoft Learn: Azure Functions Service Bus bindings", url: "https://learn.microsoft.com/en-us/azure/azure-functions/functions-bindings-service-bus" },
    ],
  },
} satisfies Pattern;
