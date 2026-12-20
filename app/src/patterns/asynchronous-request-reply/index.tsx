import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";
import { AsynchronousRequestReplyDemo } from "./Demo";

export const asynchronousRequestReplyPattern = {
  id: "asynchronous-request-reply",
  title: "非同期リクエスト・リプライ",
  englishTitle: "Asynchronous Request-Reply",
  category: "Asynchronous Processing",
  wave: 2,
  model: "stepped",
  Demo: AsynchronousRequestReplyDemo,
  summary: "時間のかかる処理を 202 Accepted で受け付け、クライアントが状態 URL をポーリングして結果を受け取ります。接続を保持して待つ方式と比べます。",
  objectives: [
    "処理がクライアントのタイムアウトより長くかかる場合、接続を保持する方式では結果を受け取れず、非同期リクエスト・リプライでは受け取れることを確認する。",
    "ポーリング間隔を変え、リクエスト数と結果が分かるまでの遅れがトレードオフになることを確認する。",
    "処理が失敗した場合も、状態 URL への問い合わせで失敗を確認できることを確かめる。",
  ],
  architecture: {
    description: "API Management 経由で届いた依頼を、API が検証してキューに入れ、202 Accepted と状態 URL を返します。ワーカーがキューから取り出して処理し、進行状況と結果を保存します。クライアントは状態 URL を呼び出して結果を確認します。",
    nodes: [
      { name: "クライアント", role: "処理を依頼し、状態 URL を定期的に確認する" },
      { ...azureServices.apiManagement, role: "依頼を受け付けて検証し、202 Accepted と Location ヘッダーを返す。状態 URL の入口にもなる", via: "POST と状態確認（GET）" },
      { ...azureServices.serviceBus, role: "受け付けた依頼をキューに保持し、ワーカーを待たずに応答できるようにする", via: "依頼をキューに追加" },
      { ...azureServices.containerApps, role: "キューから依頼を取り出して時間のかかる処理を実行するワーカー", via: "メッセージを受信" },
      { ...azureServices.cosmosDb, role: "ジョブの状態（実行中・成功・失敗）と結果の参照先を保存し、状態 URL の応答元になる", via: "状態と結果を保存・参照" },
    ],
    response: "処理が終わると状態を更新します。クライアントが状態 URL を呼ぶと、実行中は 200 と状態を、完了後は結果の URL への 303 See Other（または結果そのもの）を返します。",
  },
  notes: [
    "ポーリング間隔は、リクエストの負荷と結果が分かるまでの遅れのトレードオフです。Retry-After ヘッダーで推奨間隔を示し、クライアントが無駄に頻繁に問い合わせないようにします。",
    "202 を返す前に入力を検証し、不正な依頼はすぐ 400 で拒否します。キューに入れた後で発覚するエラーは、状態 URL の失敗として返します。",
    <>状態 URL を公開する場合、他のクライアントのジョブを参照できないよう認可を確認するか、期限付きの権限を渡します（<a href="#/patterns/valet-key">バレットキー</a>が参考になります）。</>,
    <>キューと組み合わせれば、<a href="#/patterns/queue-based-load-leveling">キューベースの負荷平準化</a>と同様に処理量の急増を吸収でき、ワーカーを増やすなら<a href="#/patterns/competing-consumers">競合コンシューマー</a>が使えます。大きな結果は<a href="#/patterns/claim-check">クレームチェック</a>で別の場所に置き、URL だけ返す方法もあります。</>,
    "使わない場面：処理がタイムアウトより十分短い場合は、同期呼び出しのほうが単純です。結果を即座に画面へ反映したい場合や、クライアントが待ち受けられる場合は、Webhook、WebSocket、SignalR などのプッシュ通知も候補です。",
    "デモのステップは仮想的な時間で、処理時間・タイムアウト・ポーリング間隔は入力した値による仮定です。Azure の実測値や既定値を示すものではありません。",
  ],
  references: [
    { label: "Microsoft Learn: 非同期リクエスト-リプライパターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/async-request-reply" },
    { label: "Microsoft Learn: Durable Functions の HTTP 機能", url: "https://learn.microsoft.com/ja-jp/azure/azure-functions/durable/durable-functions-http-features" },
  ],
  english: {
    summary: "Accept a long-running operation with 202 Accepted and let the client poll a status URL for the result. Compare it with holding the connection open until the work completes.",
    objectives: [
      "See that when the work outlasts the client’s timeout, holding the connection loses the result, while asynchronous request-reply still delivers it.",
      "Change the polling interval and see the trade-off between the number of requests and the delay before the result is known.",
      "Confirm that a failure is also discovered by asking the status URL.",
    ],
    architecture: {
      description: "A request arrives through API Management. The API validates it, puts it on a queue, and returns 202 Accepted with a status URL. A worker takes it from the queue, does the work, and stores progress and the result. The client calls the status URL to check.",
      nodes: [
        { name: "Client", role: "Submits the work and periodically checks the status URL" },
        { ...azureServices.apiManagement, role: "Accepts and validates the request, returns 202 Accepted with a Location header, and fronts the status URL", via: "POST and status checks (GET)" },
        { ...azureServices.serviceBus, role: "Holds the accepted request on a queue so the API can respond without waiting for a worker", via: "Enqueue the request" },
        { ...azureServices.containerApps, role: "Worker that takes requests from the queue and runs the long operation", via: "Receive the message" },
        { ...azureServices.cosmosDb, role: "Stores job state (running, succeeded, failed) and a pointer to the result; answers the status URL", via: "Store and read state and result" },
      ],
      response: "When the work ends, the state is updated. The status URL returns 200 with the state while running, and after completion a 303 See Other to the result URL (or the result itself).",
    },
    notes: [
      "The polling interval trades request load against how long it takes to learn the result. Use the Retry-After header to suggest an interval so clients do not poll needlessly often.",
      "Validate input before returning 202 and reject bad requests immediately with 400. Errors found after queuing are reported as a failed state on the status URL.",
      <>If the status URL is exposed, check authorization so one client cannot read another’s job, or hand out a time-limited permission (see <a href="#/patterns/valet-key">Valet Key</a>).</>,
      <>Combined with a queue, it absorbs bursts as <a href="#/patterns/queue-based-load-leveling">Queue-Based Load Leveling</a> does, and <a href="#/patterns/competing-consumers">Competing Consumers</a> scales the workers. For a large result, store it with <a href="#/patterns/claim-check">Claim Check</a> and return only a URL.</>,
      "When not to use it: if the work is comfortably shorter than the timeout, a synchronous call is simpler. If results must appear immediately or the client can listen for them, push notifications such as webhooks, WebSockets, or SignalR may fit better.",
      "Demo steps are virtual time, and processing time, timeout, and polling interval are the values you enter. They are not Azure measurements or defaults.",
    ],
    references: [
      { label: "Microsoft Learn: Asynchronous Request-Reply pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/async-request-reply" },
      { label: "Microsoft Learn: HTTP features of Durable Functions", url: "https://learn.microsoft.com/en-us/azure/azure-functions/durable/durable-functions-http-features" },
    ],
  },
} satisfies Pattern;
