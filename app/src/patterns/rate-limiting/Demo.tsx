import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useRef, useState } from "react";
import type { Language } from "../../app/language";
import { RequestBatch, RequestDots } from "../../simulation/RequestBatch";
import { revealRequestFlow } from "../../simulation/revealRequestFlow";
import {
  backendCapacity, defaultRateLimitingConfig, imposedRetryAfter, pacingRates, rateQueueDuringPlayback, simulateRateLimiting,
  type RateLimitingConfig, type RateSnapshot,
} from "./model";
import "./demo.css";

const copy = {
  ja: {
    instructions: "「開始」を押すと、1秒目に同じ件数の要求で比較を始めます。429 が返った要求は Retry-After に従って再送します。灰色の球は API へ向かう要求、赤い球は API から戻る 429 応答です。球1個が要求1件に対応します。",
    offered: "最初の要求件数",
    pace: "上流から送る上限（件 / 秒）",
    impose: `開始時に下流で 429 を発生させる（${imposedRetryAfter} 秒間）`,
    start: "開始",
    ready: "未開始",
    next: "1 秒進める",
    restart: "最初から再生",
    replay: "この秒を再生",
    done: "両方式ですべての要求が受理されました。",
    direct: "送信側のレート制限なし",
    paced: "上流で送信ペースを制御",
    caller: "呼び出し元",
    route: "要求の経路",
    sender: "送信ワーカー（レート制限）",
    queue: "送信待ちキュー",
    unsent: "未送信",
    retryQueue: "429 からの再送待ち",
    inFlight: "API 応答待ち",
    ingress: "呼び出し元から受け付け",
    received: "この秒に到着",
    backend: "バックエンド API",
    directFlow: "最初に全件を API に直送します。429 が返るたび、呼び出し元が拒否された分をまとめて再送します。",
    pacedFlow: "送信側のキューに預け、毎秒の上限内で API を呼び出します。送信した分は送信待ちから外れ、429 応答が戻った分を再送待ちに加えます。",
    sent: "この秒に送信",
    resent: "この秒に再送",
    accepted: "この秒に受理",
    delivered: "累計受理件数",
    rejected: "この秒の 429 応答",
    retrying: "再送待ち",
    backlog: "未受理",
    totalSent: "延べ API 呼び出し",
    totalRejected: "累計の 429",
    completed: "全件受理",
    second: (time: number) => `${time + 1} 秒目`,
    wait: "累計の待ち",
    pause: (second: string) => `Retry-After に従い、${second}に送信再開`,
    requestSeconds: (value: number) => `${value} 件・秒`,
    readyBudget: `両レーンの通常の下流容量: ${backendCapacity} 件 / 秒。`,
    budget: (active: number) => `両レーンの下流容量: 通常は ${backendCapacity} 件 / 秒。この秒は ${active} 件。`,
    tradeoff: "全件を届けるのに必要な API 呼び出しを比較",
    explanation: "先に送信量を抑えると、上限超過による 429 と再送を減らせます。上限を低く設定すると、全件受理は遅くなることがあります。下流の容量が急に下がると、レート制限ありでも 429 が返ります。「累計の待ち」は、送信待ちと再送待ちを含む、各要求が受理まで待った秒数の合計です。",
    outcome: (direct: number, paced: number, directTime: string, pacedTime: string) =>
      `延べ API 呼び出しは、制限なし ${direct} 回・制限あり ${paced} 回。全件受理はそれぞれ ${directTime}・${pacedTime}です。`,
    comparison: "キューによる平準化との違い",
    rateDifference: "キューは未送信の要求を保管するだけで、送信レートは決めません。レート制限を行うのは送信ワーカーです。下流 API の許容量に合わせて毎秒の呼び出し数を制御し、429 が返れば Retry-After まで送信を止めます。",
    queuePattern: "キューによる平準化",
    queueDifference: "では、仕事の受付と処理を切り離して負荷の急増を吸収します。そのデモのワーカーは、キューから取り出した仕事そのものを処理します。両方のパターンは併用できます。",
    status: (second: string, direct: number, paced: number, total: number) =>
      `${second}。受理済み：制限なし ${direct} / ${total} 件、制限あり ${paced} / ${total} 件。`,
  },
  en: {
    instructions: "Select Start to begin both lanes with the same batch in the first simulated second. Rejected requests are retried according to Retry-After. Gray dots are requests headed to the API; red dots are 429 responses coming back. Each dot represents one request.",
    offered: "Requests ready at the start",
    pace: "Upstream send limit (requests per second)",
    impose: `Impose backend 429 responses for the first ${imposedRetryAfter} seconds`,
    start: "Start",
    ready: "Not started",
    next: "Advance 1 second",
    restart: "Replay from start",
    replay: "Replay this second",
    done: "Both lanes delivered every request.",
    direct: "No sender-side rate limit",
    paced: "Paced upstream",
    caller: "Caller",
    route: "Request route",
    sender: "Sender worker (rate limiter)",
    queue: "Send queue",
    unsent: "Not yet sent",
    retryQueue: "Waiting after 429",
    inFlight: "Awaiting API response",
    ingress: "Received from caller",
    received: "Arrived this second",
    backend: "Backend API",
    directFlow: "Send all requests directly to the API. After a 429, the caller resends the rejected requests in another burst.",
    pacedFlow: "Queue requests upstream and call the API within the per-second limit. Dispatched requests leave the send queue; add them back for retry when their 429 responses return.",
    sent: "Sent this second",
    resent: "Retried this second",
    accepted: "Accepted this second",
    delivered: "Accepted so far",
    rejected: "429s this second",
    retrying: "Waiting to retry",
    backlog: "Not yet accepted",
    totalSent: "Total API calls",
    totalRejected: "Total 429s",
    completed: "All accepted by",
    second: (time: number) => `Second ${time + 1}`,
    wait: "Total queue wait",
    pause: (second: string) => `Retry-After: sending resumes in ${second}`,
    requestSeconds: (value: number) => `${value} request·s`,
    readyBudget: `Same normal backend capacity in both lanes: ${backendCapacity} requests/s.`,
    budget: (active: number) => `Identical backend capacity in both lanes: normally ${backendCapacity} requests/s, ${active} this second.`,
    tradeoff: "Compare how many API calls it takes to deliver every request",
    explanation: "Pacing requests before sending reduces 429s and retries caused by exceeding the limit. A lower send limit can delay the last acceptance. A sudden drop in backend capacity can still cause 429s even with pacing. Total queue wait adds up the time each request waits for acceptance, including time before initial sends and retries.",
    outcome: (direct: number, paced: number, directTime: string, pacedTime: string) =>
      `Total API calls: ${direct} without pacing and ${paced} with pacing. All requests are accepted in ${directTime} and ${pacedTime}, respectively.`,
    comparison: "How is this different from Queue-Based Load Leveling?",
    rateDifference: "The queue holds unsent work; it does not set the send rate. The sender worker enforces the limit. It caps API calls per second to fit the downstream allowance and pauses for Retry-After when the API returns 429.",
    queuePattern: "Queue-Based Load Leveling",
    queueDifference: "decouples work intake from processing to absorb bursts. In that demo, the worker takes jobs from the queue and processes the jobs itself. The two patterns can be used together.",
    status: (second: string, direct: number, paced: number, total: number) =>
      `${second}. Accepted without pacing: ${direct} of ${total}; with pacing: ${paced} of ${total}.`,
  },
} satisfies Record<Language, unknown>;

const bursts = Array.from({ length: 12 }, (_, index) => index + 1);
type RateText = typeof copy[Language];
const idleSender: RateSnapshot["direct"] = {
  sent: 0, accepted: 0, delivered: 0, rejection: null, backlog: 0, unsent: 0,
  resumeAt: null, totalSent: 0, totalRejected: 0, completedAt: null, queueWait: 0,
};

function RateLane({ kind, snapshot, run, offered, pace, reducedMotion, text }: {
  kind: "direct" | "paced"; snapshot: RateSnapshot | null; run: number; offered: number; pace: number; reducedMotion: boolean; text: RateText;
}) {
  const route = useRef<HTMLElement>(null);
  const [replay, setReplay] = useState(0);
  const [received, setReceived] = useState(false);
  const [returned, setReturned] = useState(false);
  const sender = snapshot?.[kind] ?? idleSender;
  const { sent, accepted, delivered, rejection, backlog, resumeAt, totalSent, totalRejected, completedAt, queueWait } = sender;
  const paced = kind === "paced";
  const incoming = snapshot?.time === 0 ? offered : 0;
  const rejected = rejection?.count ?? 0;
  const batchKey = `${run}-${snapshot?.time ?? "idle"}-${replay}`;
  const sendStage = paced && incoming ? 1 : 0;
  const responseStage = sendStage === 0 ? 1 : 2;
  const hasReceived = reducedMotion || incoming === 0 || received;
  const hasReturned = reducedMotion || returned;
  const queue = rateQueueDuringPlayback(sender, hasReceived, hasReturned);
  const retryWaiting = rejection && !hasReturned ? 0 : backlog;

  return (
    <Card as="section" aria-label={text[kind]} className={`panel lane rate-limiting-lane rate-limiting-${kind}`}>
      <div className="rate-limiting-lane-heading">
        <h3>{text[kind]}</h3>
        {snapshot && <Button type="button" variant="outline" size="sm" disabled={sent === 0 && !(paced && incoming)} onClick={() => {
          const diagram = route.current;
          if (diagram?.closest(".motion-enabled")) {
            const { top, bottom } = diagram.getBoundingClientRect();
            if (top < 8 || bottom > window.innerHeight - 8) diagram.scrollIntoView({ block: "start", behavior: "instant" });
          }
          setReceived(false);
          setReturned(false);
          setReplay(current => current + 1);
        }}>{text.replay}</Button>}
      </div>
      <p>{kind === "direct" ? text.directFlow : text.pacedFlow}</p>
      <figure ref={route} className="rate-limiting-route" aria-label={text.route} data-request-flow={paced ? "primary" : "baseline"}>
        <div className="rate-limiting-node rate-limiting-caller">
          <strong>{text.caller}</strong>
          <span>{!paced && snapshot && snapshot.time > 0 ? text.resent : text.sent}: {paced ? incoming : sent}</span>
          {paced ? <RequestDots batches={[{ count: incoming, tone: "neutral" }]} /> : <>
            <span>{text.retrying}: {retryWaiting}</span>
            <RequestDots batches={[{ count: retryWaiting, tone: "wait" }]} />
            {resumeAt !== null && <span>{text.pause(text.second(resumeAt))}</span>}
          </>}
        </div>
        {paced && <>
          <RequestBatch key={`in-${batchKey}`} batches={[{ count: incoming, tone: "neutral" }]}
            onArrival={() => setReceived(true)} />
          <div className="rate-limiting-node rate-limiting-sender">
            <strong>{text.sender}</strong>
            <span>{text.ingress}: {incoming}</span>
            <span>{text.pace}: {pace}</span>
            <span>{text.sent}: {sent}</span>
            <span className="rate-limiting-in-flight">{text.inFlight}: {hasReceived && !hasReturned ? sent : 0}</span>
            <div className="rate-limiting-queue">
              <strong className="rate-limiting-queue-count">{text.queue}: {queue.queued}</strong>
              <span className="rate-limiting-unsent">{text.unsent}: {queue.unsent}</span>
              <span className="rate-limiting-retry-queue">{text.retryQueue}: {queue.retrying}</span>
              <div className="rate-limiting-queued-dots">
                <RequestDots batches={[{ count: queue.queued, tone: "wait" }]} />
              </div>
            </div>
            {resumeAt !== null && <span>{text.pause(text.second(resumeAt))}</span>}
          </div>
        </>}
        <div className="rate-limiting-link">
          <RequestBatch key={`send-${batchKey}`} stage={sendStage} batches={[{ count: sent, tone: "neutral" }]}
            onArrival={rejection ? undefined : () => setReturned(true)} />
          {rejection && <RequestBatch key={`return-${batchKey}`} stage={responseStage} returning
            batches={[{ count: rejected, tone: "bad" }]} onArrival={() => setReturned(true)} />}
        </div>
        <div className="rate-limiting-node rate-limiting-backend">
          <strong>{text.backend}</strong>
          <strong>{text.delivered}: {delivered} / {offered}</strong>
          <span>{text.received}: {sent}</span>
          <div className="rate-limiting-results">
            <div className="good">
              <strong>{text.accepted}: {accepted}</strong>
              <RequestDots key={`accepted-${batchKey}`} settleAfter={responseStage} batches={[{ count: accepted, tone: "good" }]} />
            </div>
            <div className={rejection ? "bad" : "muted"}>
              <strong>{text.rejected}: {rejected}</strong>
              <RequestDots key={`rejected-${batchKey}`} settleAfter={responseStage} batches={[{ count: rejected, tone: "bad" }]} />
              {rejection && <code>Retry-After: {rejection.retryAfter}</code>}
            </div>
          </div>
        </div>
      </figure>
      <dl className="metrics">
        <div><dt>{text.totalSent}</dt><dd>{totalSent}</dd></div>
        <div><dt>{text.totalRejected}</dt><dd>{totalRejected}</dd></div>
        <div><dt>{text.completed}</dt><dd>{completedAt === null ? "—" : text.second(completedAt)}</dd></div>
        <div><dt>{text.backlog}</dt><dd>{backlog}</dd></div>
        <div><dt>{text.wait}</dt><dd>{text.requestSeconds(queueWait)}</dd></div>
      </dl>
    </Card>
  );
}

export function RateLimitingDemo({ language, reducedMotion }: { language: Language; reducedMotion: boolean }) {
  const text = copy[language];
  const [config, setConfig] = useState(defaultRateLimitingConfig);
  const [frame, setFrame] = useState<number | null>(null);
  const [run, setRun] = useState(0);
  const frames = simulateRateLimiting(config);
  const snapshot = frame === null ? null : frames[frame];
  const timeLabel = snapshot ? text.second(snapshot.time) : text.ready;
  const finished = frame === frames.length - 1;
  const configure = (next: RateLimitingConfig) => {
    setConfig(next);
    setFrame(null);
  };

  return (
    <div className="demo rate-limiting-learning">
      <Card className="panel settings">
        <p>{text.instructions}</p>
        <div className="field-grid">
          <Label className="field">
            {text.offered}
            <NativeSelect value={config.offered} onChange={event => configure({ ...config, offered: Number(event.currentTarget.value) })}>
              {bursts.map(count => <NativeSelectOption key={count}>{count}</NativeSelectOption>)}
            </NativeSelect>
          </Label>
          <Label className="field">
            {text.pace}
            <NativeSelect value={config.pace} onChange={event => {
              const rate = pacingRates.find(value => value === Number(event.currentTarget.value));
              if (rate !== undefined) configure({ ...config, pace: rate });
            }}>
              {pacingRates.map(rate => <NativeSelectOption key={rate}>{rate}</NativeSelectOption>)}
            </NativeSelect>
          </Label>
        </div>
        <Label className="inline-check">
          <Input type="checkbox" checked={config.imposeCooldown} onChange={event => configure({ ...config, imposeCooldown: event.currentTarget.checked })} />
          {text.impose}
        </Label>
        <div className="button-row">
          <Button type="button" disabled={finished} onClick={event => {
            revealRequestFlow(event.currentTarget);
            setFrame(current => current === null ? 0 : Math.min(current + 1, frames.length - 1));
          }}>{snapshot ? text.next : text.start}</Button>
          {snapshot && <Button variant="outline" type="button" onClick={event => {
            revealRequestFlow(event.currentTarget);
            setFrame(0);
            setRun(current => current + 1);
          }}>{text.restart}</Button>}
          <strong>{timeLabel}</strong>
        </div>
        {finished && <p>{text.done}</p>}
        <p className="sr-only" role="status">
          {snapshot ? text.status(timeLabel, snapshot.direct.delivered, snapshot.paced.delivered, config.offered) : text.ready} {finished && text.done}
        </p>
      </Card>
      <p className="muted">{snapshot ? text.budget(snapshot.capacity) : text.readyBudget}</p>
      <div className="comparison">
        <RateLane key={`direct-${run}-${frame ?? "idle"}`} kind="direct" snapshot={snapshot} run={run}
          offered={config.offered} pace={config.pace} reducedMotion={reducedMotion} text={text} />
        <RateLane key={`paced-${run}-${frame ?? "idle"}`} kind="paced" snapshot={snapshot} run={run}
          offered={config.offered} pace={config.pace} reducedMotion={reducedMotion} text={text} />
      </div>
      <Card as="section" className="panel observation">
        <h3>{text.tradeoff}</h3>
        {snapshot && snapshot.direct.completedAt !== null && snapshot.paced.completedAt !== null &&
          <p><strong>{text.outcome(snapshot.direct.totalSent, snapshot.paced.totalSent,
            text.second(snapshot.direct.completedAt), text.second(snapshot.paced.completedAt))}</strong></p>}
        <p>{text.explanation}</p>
      </Card>
      <Card as="section" className="panel lane">
        <h3>{text.comparison}</h3>
        <p>{text.rateDifference}</p>
        <p><a href="#/patterns/queue-based-load-leveling">{text.queuePattern}</a>{language === "en" && " "}{text.queueDifference}</p>
      </Card>
    </div>
  );
}
