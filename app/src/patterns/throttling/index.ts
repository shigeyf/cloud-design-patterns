import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const throttlingPattern = {
  id: "throttling",
  title: "スロットリング",
  englishTitle: "Throttling",
  category: "Load & Messaging",
  wave: 1,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.ThrottlingDemo),
  summary: "受け付け側で過剰な要求を拒否し、下流への負荷を安全な範囲に抑えます。",
  objectives: [
    "同じバーストと下流容量で、全件を転送する場合と、サーバー側で超過分を拒否する場合を比較する。",
    "毎秒の到着が処理能力を超える場合の未処理要求の蓄積と、送信を止めた後に残った処理が減る様子を確認する。",
    "受付境界が超過分を 429 で拒否し、Retry-After で再送する場合の最短待ち時間を伝えることを確認する。",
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
    "このデモは過剰分の拒否を扱います。システムによっては、優先度の低い機能を一時的に停止したり、軽量な応答に切り替えたりして負荷を下げる方法もあります。",
    "1ステップは仮想の1秒です。送信を続ける操作は毎秒同じ件数を追加し、送信しない操作は既存の要求だけを処理します。リセットや設定変更で未処理要求と累計を初期化します。",
    "デモでは下流が未処理要求を保持でき、毎秒一定件数を処理するものと仮定しています。タイムアウトや過負荷による処理能力の低下は再現しません。未処理要求の球は最大20個を表示し、残りは「+件数」で示します。",
    "スロットリングは1秒ごとの受付上限を適用し、超過分に Retry-After: 1 を返します。拒否された要求はこのデモでは再送しません。容量と応答はデモ用の設定です。",
  ],
  references: [
    { label: "Microsoft Learn: スロットリング パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/throttling" },
    { label: "RFC 6585: HTTP 429", url: "https://www.rfc-editor.org/rfc/rfc6585#section-4" },
  ],
  english: {
    summary: "Reject excess requests at the server to keep load on the backend within safe capacity.",
    objectives: [
      "With the same burst and backend capacity, compare forwarding everything with rejecting excess work at the server.",
      "Observe unfinished requests accumulating when arrivals per second exceed processing capacity, then draining after new sends stop.",
      "See how the admission boundary rejects excess requests with 429 and uses Retry-After to indicate the minimum wait before retrying.",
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
      "This demo rejects excess work. Some systems can instead reduce load by temporarily disabling low-priority features or returning cheaper responses.",
      "Each step is one simulated second. Advancing with a send adds the same number each second; advancing without sending processes only existing requests. Reset or a settings change clears unfinished work and totals.",
      "The demo assumes the backend can retain unfinished requests and processes a fixed number each second. It does not simulate timeouts or capacity degradation under overload. Up to 20 unfinished-request dots are shown; additional requests appear as a +count.",
      "Throttling applies a per-second admission limit and returns Retry-After: 1 for excess requests. This demo does not retry rejected requests. Capacity and responses are demonstration settings.",
    ],
    references: [
      { label: "Microsoft Learn: Throttling pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/throttling" },
      { label: "RFC 6585: HTTP 429", url: "https://www.rfc-editor.org/rfc/rfc6585#section-4" },
    ],
  },
} satisfies Pattern;
