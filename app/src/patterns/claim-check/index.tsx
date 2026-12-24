import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const claimCheckPattern = {
  id: "claim-check",
  englishTitle: "Claim Check",
  title: "クレームチェック",
  category: "Asynchronous Processing",
  wave: 2,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.ClaimCheckDemo),
  summary: "大きな本文はメッセージに載せず外部に保存し、メッセージには小さな参照だけを載せます。",
  objectives: [
    "同じ本文を、メッセージに載せて送る場合と、Blob に保存して参照だけを送る場合で比べる。",
    "サイズ上限による拒否、ブローカーを通るデータ量、保存期間切れ、送信側の停止で残る孤立データを確認する。",
  ],
  architecture: {
    description: "送信側は本文を Blob Storage に保存し、保存に成功した後で、その参照だけを載せたメッセージを Service Bus に送ります。受信側は参照を使って本文を取得します。",
    nodes: [
      { ...azureServices.appService, role: "本文を生成し、先に保存してから参照を送る送信側" },
      { ...azureServices.storageAccounts, role: "大きな本文を保持し、アクセス制御と保存期間のルールを適用", via: "本文を保存" },
      { ...azureServices.serviceBus, role: "参照だけを載せた小さなメッセージを配送", via: "参照を載せたメッセージを送信" },
      { ...azureServices.functions, role: "Service Bus トリガーで受信し、参照から本文を取得して処理", via: "受信" },
    ],
    response: "Azure Functions → Azure Blob Storage：受信した参照を使って本文を取得し、処理に成功したら削除します。アクセス権はマネージド ID などで Blob 側に付与し、参照に認証情報を含めません。",
  },
  notes: [
    "メッセージが上限に収まり、遅延が重要なら、そのまま送るほうが単純です。Service Bus の 1 メッセージの上限は Standard で 256 KB、Premium では AMQP で最大 100 MB（HTTP は 1 MB）です。Premium で足りるなら外部保管は不要かもしれません。上限は変わる可能性があるため、最新の公式ドキュメントで確認してください。",
    "本文の保存とメッセージの送信は 1 つのトランザクションにできません。保存後・送信前に送信側が停止すると、参照のない Blob（孤立データ）が残ります。参照は保存に成功した後で送り、重複配信に備えて受信側は同じ参照を複数回処理しても安全にします。",
    "本文を誰が削除するかを決めます。通常は受信側が処理後に削除し、取りこぼしは保存期間のルール（Blob のライフサイクル管理など）で消します。ライフサイクル管理は日数で条件を指定し、定期的に実行されるため、短い有効期限には向きません。保存期間はメッセージが待ちうる最長時間より長くします。",
    <>参照に SAS トークンやキーを埋め込まず、Blob を公開しません。送信側・受信側がそれぞれのマネージド ID と Azure のロールベースのアクセス制御で Blob にアクセスします。受信側などに一時的なアクセス権を渡す必要があるときは<a href="#/patterns/valet-key">バレットキー</a>を検討します。</>,
    <>本文の取得という往復と、Blob への依存が加わります。Blob が使えなければ、メッセージが届いても処理は止まります。受信側が追いつかず待ちが増える問題は<a href="#/patterns/queue-based-load-leveling">キューによる負荷平準化</a>の観点で別に扱います。</>,
    "デモのサイズ・保存期間・滞留量は仮想の単位とステップで、Azure の実測値や制限値ではありません。リトライや重複配信は再現しません。",
  ],
  references: [
    { label: "Microsoft Learn: クレーム チェック パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/claim-check" },
    { label: "Microsoft Learn: Service Bus のクォータと制限", url: "https://learn.microsoft.com/ja-jp/azure/service-bus-messaging/service-bus-quotas" },
    { label: "Microsoft Learn: Blob Storage のライフサイクル管理", url: "https://learn.microsoft.com/ja-jp/azure/storage/blobs/lifecycle-management-overview" },
  ],
  english: {
    summary: "Keep a large payload out of the message: store it externally and put only a small reference in the message.",
    objectives: [
      "Compare the same payload sent inside the message with storing it in Blob Storage and sending only a reference.",
      "See size-limit rejections, the data volume passing through the broker, expired claims, and the orphan data left when a producer crashes.",
    ],
    architecture: {
      description: "The producer stores the payload in Blob Storage and, only after the write succeeds, sends a message carrying just the reference to Service Bus. The consumer uses the reference to fetch the payload.",
      nodes: [
        { ...azureServices.appService, role: "Producer that generates the payload, stores it first, then sends the reference" },
        { ...azureServices.storageAccounts, role: "Holds the large payload and applies access control and retention rules", via: "Store payload" },
        { ...azureServices.serviceBus, role: "Delivers the small message that carries only the reference", via: "Send message with reference" },
        { ...azureServices.functions, role: "Receives through a Service Bus trigger, fetches the payload by reference, and processes it", via: "Receive" },
      ],
      response: "Azure Functions → Azure Blob Storage: the consumer fetches the payload with the received reference and deletes it after successful processing. Grant access on the Blob side, for example through managed identities; the reference carries no credentials.",
    },
    notes: [
      "If messages fit the limit and latency matters, sending them inline is simpler. A Service Bus message can be up to 256 KB on Standard, and on Premium up to 100 MB over AMQP (1 MB over HTTP). If Premium is enough, you may not need external storage. Limits can change, so check the current documentation.",
      "Storing the payload and sending the message can't be one transaction. If the producer crashes after storing and before sending, a blob with no reference is left behind (orphan data). Send the reference only after the write succeeds, and make the consumer safe against processing the same reference more than once.",
      "Decide who deletes the payload. Usually the consumer deletes it after processing, and a retention rule (such as Blob lifecycle management) removes leftovers. Lifecycle management conditions are expressed in days and run periodically, so it isn't suited to short expiry times. Keep retention longer than the longest time a message can wait.",
      <>Don't embed SAS tokens or keys in the reference, and don't make the blobs public. Let the producer and consumer access Blob Storage with their own managed identities and Azure role-based access control. If you must hand out temporary access, consider the <a href="#/patterns/valet-key">Valet Key pattern</a>.</>,
      <>Fetching the payload adds a round trip and a dependency on Blob Storage: if it is unavailable, messages arrive but can't be processed. Consumers that fall behind and let work pile up are a separate concern; see <a href="#/patterns/queue-based-load-leveling">Queue-Based Load Leveling</a>.</>,
      "The sizes, retention, and held volumes in the demo are virtual units and steps, not Azure measurements or limits. Retries and duplicate delivery are not simulated.",
    ],
    references: [
      { label: "Microsoft Learn: Claim Check pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/claim-check" },
      { label: "Microsoft Learn: Service Bus quotas and limits", url: "https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-quotas" },
      { label: "Microsoft Learn: Blob Storage lifecycle management", url: "https://learn.microsoft.com/en-us/azure/storage/blobs/lifecycle-management-overview" },
    ],
  },
} satisfies Pattern;
