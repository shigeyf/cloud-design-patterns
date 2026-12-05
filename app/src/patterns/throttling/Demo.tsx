import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useEffect, useState } from "react";
import type { Language } from "../../app/language";
import { RequestBatch, RequestDots } from "../../simulation/RequestBatch";
import { revealRequestFlow } from "../../simulation/revealRequestFlow";
import {
  advanceThrottling, defaultThrottlingConfig, initialThrottlingState,
  type BackendProgress, type ThrottlingConfig, type ThrottlingState,
} from "./model";
import "./demo.css";

const copy = {
  ja: {
    instructions: "「開始」で1秒目の要求を送ります。「1秒進めて送信」は、次の秒に同じ件数を追加します。下流は毎秒、処理能力の件数まで処理し、未処理分を次の秒へ持ち越します。「送信せず1秒進める」で、残った要求が減る様子を確認できます。球1個が要求1件です。",
    offered: "一斉に送る件数",
    capacity: "下流の処理能力（件／秒）",
    unprotected: "スロットリングなし",
    protected: "サーバーでスロットリング",
    allForwarded: "全件を下流へ転送します。毎秒の到着が処理能力を超えると、未処理要求が蓄積します。",
    protectedFlow: "受け付け側が安全容量までを下流に転送し、超過分はその場で拒否します。",
    forwarded: "下流へ転送",
    pending: "未処理要求",
    processed: "この秒に処理",
    totalProcessed: "累計処理件数",
    totalRejected: "累計拒否件数",
    arriving: "送信中",
    processing: "処理中",
    settled: "この秒の処理完了",
    rejected: "下流に届かず拒否",
    start: "開始",
    ready: "未開始",
    next: "1秒進めて送信",
    drain: "送信せず1秒進める",
    reset: "リセット",
    second: (number: number) => `${number} 秒目`,
    caller: "呼び出し元",
    flow: "バーストの経路",
    admission: "受け付け境界",
    passThrough: "受け付け制限なし",
    backend: "バックエンド API",
    rejectPath: "拒否された要求",
    requests: (count: number) => `${count} 件`,
    noRejection: "容量内のため拒否なし。Retry-After も返しません。",
    retryAfter: (seconds: number) => `再送する場合の最短待ち時間は ${seconds} 秒です。`,
    budget: (value: number) => `下流の処理能力は両レーンとも ${value} 件／秒`,
    tradeoff: "超過分を拒否して、受理した処理を守る",
    explanation: "処理能力を超える到着が続くと、スロットリングなしでは未処理要求が増え続けます。ありでは、その秒の超過分を入口で拒否し、下流に持ち越す仕事を抑えます。送信を止めても、既に下流へ届いた要求は処理されるまで残ります。",
    status: (direct: number, guarded: number, rejected: number) =>
      `未処理要求: スロットリングなし ${direct} 件、あり ${guarded} 件。累計拒否 ${rejected} 件。`,
  },
  en: {
    instructions: "Start sends requests in the first second. Advance and send adds the same number in the next second. The backend processes up to its capacity each second and carries unfinished work forward. Advance without sending shows the remaining work draining. Each dot is one request.",
    offered: "Requests in the burst",
    capacity: "Backend processing capacity (requests per second)",
    unprotected: "Without throttling",
    protected: "Server-side throttling",
    allForwarded: "Forward every request. When arrivals per second exceed processing capacity, unfinished requests accumulate.",
    protectedFlow: "The server forwards up to safe capacity and rejects excess requests at the door.",
    forwarded: "Forwarded to backend",
    pending: "Unfinished requests",
    processed: "Processed this second",
    totalProcessed: "Processed so far",
    totalRejected: "Total rejected",
    arriving: "Sending",
    processing: "Processing",
    settled: "Second completed",
    rejected: "Rejected before backend",
    start: "Start",
    ready: "Not started",
    next: "Advance and send",
    drain: "Advance without sending",
    reset: "Reset",
    second: (number: number) => `Second ${number}`,
    caller: "Caller",
    flow: "Burst route",
    admission: "Admission boundary",
    passThrough: "No admission check",
    backend: "Backend API",
    rejectPath: "Rejected work",
    requests: (count: number) => `${count} requests`,
    noRejection: "Within capacity: no rejections and no Retry-After header.",
    retryAfter: (seconds: number) => `Minimum wait before retrying: ${seconds} s.`,
    budget: (value: number) => `Same backend processing capacity in both lanes: ${value} requests per second`,
    tradeoff: "Reject excess work to protect admitted requests",
    explanation: "When arrivals keep exceeding processing capacity, unfinished requests keep growing without throttling. With throttling, admission rejects each second's excess to limit work carried forward. Stopping new sends does not remove requests already at the backend; they remain until processed.",
    status: (direct: number, guarded: number, rejected: number) =>
      `Unfinished requests: ${direct} without throttling, ${guarded} with throttling. Total rejected: ${rejected}.`,
  },
} satisfies Record<Language, unknown>;

const bursts = Array.from({ length: 16 }, (_, index) => index);
const capacities = Array.from({ length: 10 }, (_, index) => index + 1);
type ThrottlingText = typeof copy[Language];

function AdmissionFlow({ offered, forwarded, rejected, step, work, previousPending, arrived, settled, onArrival, text }: {
  offered: number;
  forwarded: number;
  rejected?: number;
  step: number;
  work: BackendProgress;
  previousPending: number;
  arrived: boolean;
  settled: boolean;
  onArrival?: () => void;
  text: ThrottlingText;
}) {
  const pending = !arrived ? previousPending : settled ? work.pending : previousPending + forwarded;
  const visiblePending = Math.min(pending, 20);
  return (
    <figure className="throttling-flow" aria-label={text.flow} data-request-flow={rejected !== undefined ? "primary" : "baseline"}>
      <div className="throttling-node">
        <strong>{text.caller}</strong><span>{text.requests(offered)}</span>
        <RequestDots batches={[{ count: offered, tone: "neutral" }]} />
      </div>
      <RequestBatch key={`arrivals-${step}`} batches={[{ count: offered, tone: "neutral" }]} />
      <div className={`throttling-node${rejected !== undefined ? " throttling-boundary" : ""}`}>
        <strong>{rejected === undefined ? text.passThrough : text.admission}</strong>
      </div>
      <div className={`throttling-branches${rejected !== undefined ? " throttling-fork" : ""}`}>
        <div className="throttling-branch">
          <RequestBatch key={`forwarded-${step}`} stage={1} batches={[{ count: forwarded, tone: "neutral" }]} onArrival={onArrival} />
          <div className="throttling-node throttling-backend">
            <strong>{text.backend}</strong><span>{text.forwarded}: {forwarded}</span>
            <strong className="throttling-pending">{text.pending}: {pending}</strong>
            <div className="throttling-pending-dots">
              <RequestDots batches={[{ count: visiblePending, tone: "wait" }]} />
              <span>{pending > visiblePending && `+${text.requests(pending - visiblePending)}`}</span>
            </div>
            <span>{text.processing}: {arrived && !settled ? work.processed : 0}</span>
            <span className="throttling-processed">{text.processed}: {settled ? work.processed : 0}</span>
          </div>
        </div>
        {rejected !== undefined && (
          <div className="throttling-branch">
            <RequestBatch key={`rejected-${step}`} stage={1} batches={[{ count: rejected, tone: "bad" }]} />
            <div className="throttling-node throttling-reject">
              <strong>{text.rejectPath}</strong><span>{text.requests(rejected)}{rejected > 0 && " · 429"}</span>
              <RequestDots key={`blocked-${step}`} settleAfter={2} batches={[{ count: rejected, tone: "bad" }]} />
            </div>
          </div>
        )}
      </div>
    </figure>
  );
}

export function ThrottlingDemo({ language, reducedMotion }: { language: Language; reducedMotion: boolean }) {
  const text = copy[language];
  const [config, setConfig] = useState(defaultThrottlingConfig);
  const [frames, setFrames] = useState<{ current: ThrottlingState; previous: ThrottlingState | null }>(() => ({
    current: initialThrottlingState(defaultThrottlingConfig), previous: null,
  }));
  const { current, previous } = frames;
  const { step, offered, capacity, unprotected, protected: guarded } = current;
  const [arrivedFrame, setArrivedFrame] = useState<ThrottlingState>();
  const [settledFrame, setSettledFrame] = useState<ThrottlingState>();
  const started = step > 0;
  const arrived = reducedMotion || offered === 0 || arrivedFrame === current;
  const settled = reducedMotion || !started || settledFrame === current;
  const busy = !settled;
  const { rejection } = guarded;
  const retryHeader = rejection && `Retry-After: ${rejection.retryAfter}`;
  const reset = (settings: ThrottlingConfig) => {
    setFrames({ current: initialThrottlingState(settings), previous: null });
  };
  const configure = (next: ThrottlingConfig) => {
    setConfig(next);
    reset(next);
  };
  const advance = (send: boolean) => setFrames(({ current: before }) => ({
    current: advanceThrottling(before, config, send ? config.offered : 0), previous: before,
  }));
  const directProcessed = settled ? unprotected.totalProcessed : previous?.unprotected.totalProcessed ?? 0;
  const guardedProcessed = settled ? guarded.totalProcessed : previous?.protected.totalProcessed ?? 0;

  useEffect(() => {
    if (!arrived || settled) return;
    const timer = window.setTimeout(() => setSettledFrame(current), 600);
    return () => window.clearTimeout(timer);
  }, [arrived, settled, current]);

  return (
    <div className="demo throttling-learning">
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
            {text.capacity}
            <NativeSelect value={config.capacity} onChange={event => configure({ ...config, capacity: Number(event.currentTarget.value) })}>
              {capacities.map(count => <NativeSelectOption key={count}>{count}</NativeSelectOption>)}
            </NativeSelect>
          </Label>
        </div>
        <div className="button-row">
          <Button type="button" disabled={busy} onClick={event => {
            revealRequestFlow(event.currentTarget);
            advance(true);
          }}>{started ? text.next : text.start}</Button>
          <Button variant="outline" type="button" disabled={!started || busy} onClick={event => {
            revealRequestFlow(event.currentTarget);
            advance(false);
          }}>{text.drain}</Button>
          <Button variant="outline" type="button" onClick={() => reset(config)}>{text.reset}</Button>
          <strong>{started ? text.second(step) : text.ready}</strong>
          {started && <span className="throttling-phase">{settled ? text.settled : arrived ? text.processing : text.arriving}</span>}
        </div>
        <p className="sr-only" role="status">
          {started ? `${text.second(step)}. ${settled
            ? text.status(unprotected.pending, guarded.pending, guarded.totalRejected)
            : arrived ? text.processing : text.arriving}` : text.ready}
        </p>
      </Card>
      <p className="muted">{text.budget(capacity)}</p>
      <div className="comparison">
        <Card as="section" className="panel lane throttling-lane">
          <h3>{text.unprotected}</h3>
          <p>{text.allForwarded}</p>
          <AdmissionFlow offered={offered} forwarded={unprotected.forwarded} step={step} work={unprotected}
            previousPending={previous?.unprotected.pending ?? 0} arrived={arrived} settled={settled} text={text} />
          <dl className="metrics">
            <div><dt>{text.forwarded}</dt><dd>{unprotected.forwarded}</dd></div>
            <div><dt>{text.totalProcessed}</dt><dd>{directProcessed}</dd></div>
          </dl>
        </Card>
        <Card as="section" className="panel lane throttling-lane">
          <h3>{text.protected}</h3>
          <p>{text.protectedFlow}</p>
          <AdmissionFlow offered={offered} forwarded={guarded.forwarded} rejected={rejection?.count ?? 0} step={step} work={guarded}
            previousPending={previous?.protected.pending ?? 0} arrived={arrived} settled={settled}
            onArrival={() => setArrivedFrame(current)} text={text} />
          <dl className="metrics">
            <div><dt>{text.forwarded}</dt><dd>{guarded.forwarded}</dd></div>
            <div><dt>{text.totalProcessed}</dt><dd>{guardedProcessed}</dd></div>
            <div><dt>{text.rejected}</dt><dd>{rejection?.count ?? 0}</dd></div>
            <div><dt>{text.totalRejected}</dt><dd>{arrived ? guarded.totalRejected : previous?.protected.totalRejected ?? 0}</dd></div>
          </dl>
          {rejection ? (
            <p><strong className="bad">{rejection.status} Too Many Requests</strong><br />
              <code>{retryHeader}</code> — {text.retryAfter(rejection.retryAfter)}</p>
          ) : started && <p>{text.noRejection}</p>}
        </Card>
      </div>
      <Card as="section" className="panel observation">
        <h3>{text.tradeoff}</h3>
        <p>{text.explanation}</p>
      </Card>
    </div>
  );
}
