import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useState } from "react";
import type { Language } from "../../app/language";
import { RequestBatch, RequestDots } from "../../simulation/RequestBatch";
import { revealRequestFlow } from "../../simulation/revealRequestFlow";
import {
  backendCapacity, defaultRateLimitingConfig, imposedRetryAfter, pacingRates, simulateRateLimiting,
  type RateLimitingConfig, type RateSnapshot,
} from "./model";
import "./demo.css";

const copy = {
  ja: {
    instructions: "0 秒に呼び出し元が全件を送ります。左は全件がすぐバックエンドに届き、右は送信ワーカーがキューで受け付け、設定した件数ずつ送ります。球1個が要求1件です。",
    offered: "最初の要求件数",
    pace: "上流から送る上限（件 / 秒）",
    impose: `開始時に下流で 429 を発生させる（${imposedRetryAfter} 秒間）`,
    next: "1 秒進める",
    reset: "開始時点に戻す",
    done: "上流のキューが空になりました。",
    direct: "一括送信（再送なし）",
    paced: "上流で送信ペースを制御",
    caller: "呼び出し元",
    route: "要求の経路",
    queue: "送信ワーカー（待機キュー）",
    ingress: "呼び出し元から受け付け",
    release: "下流へ送信",
    backend: "バックエンド API",
    paused: "送信停止中",
    directFlow: "全件を最初に送信します。下流の 429 で拒否された要求は再送しません。",
    pacedFlow: "送信枠がある分だけ要求を送ります。429 を受けた要求はキューに残します。",
    sent: "この秒に送信",
    accepted: "この秒に受理",
    delivered: "累計の受理",
    rejected: "この秒の 429 応答",
    dropped: "再送せず終了",
    backlog: "送信側で待機中",
    wait: "累計の待ち",
    pause: (time: number) => `Retry-After に従い、${time} 秒まで上流の送信を停止します。`,
    time: (value: number) => `経過: ${value} 秒`,
    requestSeconds: (value: number) => `${value} 件・秒`,
    budget: (active: number) => `両レーンの下流容量: 通常は ${backendCapacity} 件 / 秒。この秒は ${active} 件。`,
    tradeoff: "拒否を減らす代わりにキューで待つ",
    explanation: "バックエンドの容量は左右で同じです。送信側で一度に送る件数を抑えると、超過分を捨てずに後で届けられます。その代わり、送信待ちが発生します。「累計の待ち」は、各要求が待った秒数の合計です。",
    status: (time: number, sent: number, backlog: number) => `${time} 秒。送信ペースの制御: ${sent} 件送信、${backlog} 件待機。`,
  },
  en: {
    instructions: "The caller sends the full batch at 0 seconds. On the left it all reaches the backend immediately. On the right a sender worker queues the batch and releases only the configured number per second. Each dot is one request.",
    offered: "Requests ready at the start",
    pace: "Upstream send limit (requests per second)",
    impose: `Impose backend 429 responses for the first ${imposedRetryAfter} seconds`,
    next: "Advance 1 second",
    reset: "Back to start",
    done: "The upstream queue is empty.",
    direct: "Single burst (no retries)",
    paced: "Paced upstream",
    caller: "Caller",
    route: "Request route",
    queue: "Sender worker (with queue)",
    ingress: "Received from caller",
    release: "Send to backend",
    backend: "Backend API",
    paused: "Sending paused",
    directFlow: "Send all requests at once. Requests that receive a backend 429 are not retried.",
    pacedFlow: "Release only as many requests as the send limit allows. Keep any requests that receive a 429 in the upstream queue.",
    sent: "Sent this second",
    accepted: "Accepted this second",
    delivered: "Total accepted",
    rejected: "429s this second",
    dropped: "Dropped without retry",
    backlog: "Upstream backlog",
    wait: "Total queue wait",
    pause: (time: number) => `The sender pauses until ${time} s to honor Retry-After.`,
    time: (value: number) => `Elapsed: ${value} s`,
    requestSeconds: (value: number) => `${value} request·s`,
    budget: (active: number) => `Identical backend capacity in both lanes: normally ${backendCapacity} requests/s, ${active} this second.`,
    tradeoff: "Fewer rejections, more time in the queue",
    explanation: "Both lanes have the same backend capacity. Pacing lets the sender deliver the excess later rather than lose it to rejection. The trade-off is queueing delay. Total queue wait adds up the time each request spent waiting.",
    status: (time: number, sent: number, backlog: number) => `${time} s. Paced sender: ${sent} sent, ${backlog} queued.`,
  },
} satisfies Record<Language, unknown>;

const bursts = Array.from({ length: 12 }, (_, index) => index + 1);
type RateText = typeof copy[Language];

function RateLane({ kind, snapshot, run, offered, pace, text }: {
  kind: "direct" | "paced"; snapshot: RateSnapshot; run: number; offered: number; pace: number; text: RateText;
}) {
  const { sent, accepted, delivered, rejection } = snapshot[kind];
  const paced = kind === "paced" ? snapshot.paced : null;
  const paused = paced !== null && paced.resumeAt !== null && sent === 0;
  const incoming = snapshot.time === 0 ? offered : 0;
  const rejected = rejection?.count ?? 0;
  const batchKey = `${run}-${snapshot.time}`;

  return (
    <Card as="section" className="panel lane">
      <h3>{text[kind]}</h3>
      <p>{kind === "direct" ? text.directFlow : text.pacedFlow}</p>
      <figure className="rate-limiting-route" aria-label={text.route} data-request-flow={paced ? "primary" : "baseline"}>
        <div className="rate-limiting-node">
          <strong>{text.caller}</strong>
          <span>{text.sent}: {incoming}</span>
          <RequestDots batches={[{ count: incoming, tone: "neutral" }]} />
        </div>
        {paced && <>
          <RequestBatch key={`in-${batchKey}`} batches={[{ count: incoming, tone: "neutral" }]} />
          <div className="rate-limiting-node">
            <strong>{text.queue}</strong>
            <span>{text.ingress}: {incoming}</span>
            <span>{text.pace}: {pace}</span>
            <span>{text.backlog}: {paced.backlog}</span>
            <RequestDots key={`queued-${batchKey}`} settleAfter={incoming ? 1 : undefined} batches={[{ count: paced.backlog, tone: "wait" }]} />
          </div>
        </>}
        <RequestBatch key={`send-${batchKey}`} stage={paced && incoming ? 1 : 0} batches={[{ count: sent, tone: "neutral" }]} />
        <div className="rate-limiting-node">
          <strong>{text.backend}</strong>
          <span>{paused ? text.paused : text.release}: {sent}</span>
          <span>{text.accepted}: {accepted}</span>
          <RequestDots key={`accepted-${batchKey}`} settleAfter={paced && incoming ? 2 : 1} batches={[{ count: accepted, tone: "good" }]} />
        </div>
        {rejection && <>
          <RequestBatch key={`out-${batchKey}`} stage={paced && incoming ? 2 : 1} batches={[{ count: rejected, tone: "bad" }]} />
          <div className="rate-limiting-node rate-limiting-rejection">
            <strong className="bad">{text.rejected}: {rejected}</strong>
            <RequestDots key={`rejected-${batchKey}`} settleAfter={paced && incoming ? 3 : 2} batches={[{ count: rejected, tone: "bad" }]} />
            <code>Retry-After: {rejection.retryAfter}</code>
          </div>
        </>}
      </figure>
      <dl className="metrics">
        <div><dt>{text.sent}</dt><dd>{sent}</dd></div>
        <div><dt>{text.accepted}</dt><dd>{accepted}</dd></div>
        <div><dt>{text.delivered}</dt><dd>{delivered}</dd></div>
        <div><dt>{text.rejected}</dt><dd>{rejection?.count ?? 0}</dd></div>
        {paced ? <>
          <div><dt>{text.backlog}</dt><dd>{paced.backlog}</dd></div>
          <div><dt>{text.wait}</dt><dd>{text.requestSeconds(paced.queueWait)}</dd></div>
        </> : <div><dt>{text.dropped}</dt><dd>{snapshot.direct.dropped}</dd></div>}
      </dl>
      {paced && paced.resumeAt !== null && <p className="wait">{text.pause(paced.resumeAt)}</p>}
    </Card>
  );
}

export function RateLimitingDemo({ language }: { language: Language }) {
  const text = copy[language];
  const [config, setConfig] = useState(defaultRateLimitingConfig);
  const [second, setSecond] = useState(0);
  const [run, setRun] = useState(0);
  const frames = simulateRateLimiting(config);
  const snapshot = frames[second];
  const { time, capacity, paced } = snapshot;
  const finished = second === frames.length - 1;
  const reset = () => {
    setSecond(0);
    setRun(current => current + 1);
  };
  const configure = (next: RateLimitingConfig) => {
    setConfig(next);
    reset();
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
            setSecond(current => Math.min(current + 1, frames.length - 1));
          }}>{text.next}</Button>
          <Button variant="outline" type="button" onClick={event => {
            revealRequestFlow(event.currentTarget);
            reset();
          }}>{text.reset}</Button>
          <strong>{text.time(time)}</strong>
        </div>
        {finished && <p>{text.done}</p>}
        <p className="sr-only" role="status">{text.status(time, paced.sent, paced.backlog)} {
          paced.resumeAt !== null ? text.pause(paced.resumeAt) : finished ? text.done : ""
        }</p>
      </Card>
      <p className="muted">{text.budget(capacity)}</p>
      <div className="comparison">
        <RateLane kind="direct" snapshot={snapshot} run={run} offered={config.offered} pace={config.pace} text={text} />
        <RateLane kind="paced" snapshot={snapshot} run={run} offered={config.offered} pace={config.pace} text={text} />
      </div>
      <Card as="section" className="panel observation">
        <h3>{text.tradeoff}</h3>
        <p>{text.explanation}</p>
      </Card>
    </div>
  );
}
