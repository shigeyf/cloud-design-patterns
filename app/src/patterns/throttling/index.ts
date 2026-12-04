import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";
import { ThrottlingDemo } from "./Demo";

export const throttlingPattern = {
  id: "throttling",
  title: "スロットリング",
  englishTitle: "Throttling",
  category: "Load & Messaging",
  wave: 1,
  model: "switchable",
  Demo: ThrottlingDemo,
  summary: "受け付け側で過剰な要求を拒否し、下流への負荷を安全な範囲に抑えます。",
  objectives: [
    "同じバーストと下流容量で、全件を転送する場合と、サーバー側で超過分を拒否する場合を比較する。",
    "429 と Retry-After を返しても、拒否分はサーバーに蓄積されず、再送が成功する保証もないことを説明する。",
  ],
  architecture: {
    description: "Azure App Service 上の API が受け付け上限を判定します。上限を超えた要求は API が拒否し、共有データベースには到達しません。",
    nodes: [
      { name: "呼び出し元", role: "API に要求を送信する" },
      { ...azureServices.appService, role: "API がアプリケーション独自の受け付け上限を適用", via: "HTTP 要求" },
      { ...azureServices.sqlDatabase, role: "API が受理した処理だけを実行する共有データベース", via: "受理分のみ" },
    ],
    response: "超過した要求には API が 429 を返します。この例では Retry-After で再送までの待ち時間を知らせます。",
  },
  notes: [
    "安全容量は処理の重さや下流の状態によって変わります。実測に基づいて上限を設定し、複数インスタンスが容量を共有する場合は受け付け量を調整します。",
    "Retry-After で示すのは再送までの待ち時間であり、容量の予約ではありません。呼び出し側では再試行の可否と上限を決め、一斉に再送しない工夫が必要です。",
    "このデモは過剰分の拒否を扱います。システムによっては、優先度の低い機能を一時的に停止したり、軽量な応答に切り替えたりして負荷を下げる方法もあります。",
    "この例は一斉到着と固定窓を使い、待機キューを持ちません。Azure サービスの既定上限や HTTP 応答を示すものではありません。",
  ],
  references: [
    { label: "Microsoft Learn: スロットリング パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/throttling" },
    { label: "RFC 6585: HTTP 429", url: "https://www.rfc-editor.org/rfc/rfc6585#section-4" },
  ],
  english: {
    summary: "Reject excess requests at the server to keep load on the backend within safe capacity.",
    objectives: [
      "With the same burst and backend capacity, compare forwarding everything with rejecting excess work at the server.",
      "Explain why a 429 with Retry-After neither queues rejected work on the server nor guarantees a successful retry.",
    ],
    architecture: {
      description: "The API on Azure App Service decides which requests to admit. It rejects excess requests before they reach the shared database.",
      nodes: [
        { name: "Caller", role: "Sends requests to the API" },
        { ...azureServices.appService, role: "Hosts the API that enforces an application-defined admission limit", via: "HTTP requests" },
        { ...azureServices.sqlDatabase, role: "Shared database that handles only work admitted by the API", via: "Admitted work only" },
      ],
      response: "The API returns 429 for excess requests. In this example it sets Retry-After to tell callers how long to wait before trying again.",
    },
    notes: [
      "Safe capacity depends on request cost and backend health. Set limits from measurements and coordinate admission if several instances share that capacity.",
      "Retry-After indicates a wait, not a reservation. Callers need retry eligibility and limits and should avoid synchronized retries.",
      "This demo rejects excess work. Some systems can instead reduce load by temporarily disabling low-priority features or returning cheaper responses.",
      "The demo uses a burst at the start of a fixed window and has no wait queue. It does not show Azure service defaults or promise a particular HTTP response.",
    ],
    references: [
      { label: "Microsoft Learn: Throttling pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/throttling" },
      { label: "RFC 6585: HTTP 429", url: "https://www.rfc-editor.org/rfc/rfc6585#section-4" },
    ],
  },
} satisfies Pattern;
