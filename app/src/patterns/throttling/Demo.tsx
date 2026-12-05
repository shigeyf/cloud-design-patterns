import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useState } from "react";
import type { Language } from "../../app/language";
import { RequestBatch, RequestDots } from "../../simulation/RequestBatch";
import { revealRequestFlow } from "../../simulation/revealRequestFlow";
import { defaultThrottlingConfig, simulateThrottling, type ThrottlingConfig } from "./model";
import "./demo.css";

const copy = {
  ja: {
    instructions: "「開始」を押すと、両レーンに同じ件数が一斉に届きます。球1個が要求1件です。要求が下流に届くか、入口で止まるかを見比べられます。",
    offered: "一斉に送る件数",
    capacity: "下流の安全容量（1 窓あたりの件数）",
    window: "時間窓の長さ",
    windowHelp: "時間窓の開始時に一斉送信し、窓の長さを拒否応答の Retry-After に使います。",
    unprotected: "スロットリングなし",
    protected: "サーバーでスロットリング",
    allForwarded: "受け付け側は全件を転送します。安全枠に収まらない要求も下流に届き、下流で過負荷を引き起こすおそれがあります。",
    protectedFlow: "受け付け側が安全容量までを下流に転送し、超過分はその場で拒否します。",
    forwarded: "下流へ転送",
    excess: "下流の安全枠に収まらない到着",
    safeSlots: "安全枠の使用",
    headroom: "下流の残り枠",
    rejected: "下流に届かず拒否",
    start: "開始",
    ready: "未開始",
    replay: "同じ条件で再実行",
    burst: (number: number) => `バースト ${number}`,
    caller: "呼び出し元",
    flow: "バーストの経路",
    admission: "受け付け境界",
    passThrough: "受け付け制限なし",
    backend: "バックエンド API",
    rejectPath: "拒否された要求",
    requests: (count: number) => `${count} 件`,
    noRejection: "容量内のため拒否なし。Retry-After も返しません。",
    retryAfter: (seconds: number) => `再送する場合の最短待ち時間は ${seconds} 秒です。`,
    seconds: (value: number) => `${value} 秒`,
    budget: (value: number) => `下流の安全容量は両レーンとも 1 窓あたり ${value} 件`,
    tradeoff: "超過分を拒否して、受理した処理を守る",
    explanation: "安全容量を超えた要求を入口で拒否することで、下流の負荷を抑え、転送した要求が遅延やタイムアウトに巻き込まれるリスクを減らします。",
    status: (forwarded: number, rejected: number) => `スロットリング: ${forwarded} 件を下流へ転送、${rejected} 件を拒否。`,
  },
  en: {
    instructions: "Select Start to send the same burst to both lanes. Each dot is one request. Compare which requests reach the backend and which stop at admission.",
    offered: "Requests in the burst",
    capacity: "Safe backend capacity (requests per window)",
    window: "Window length",
    windowHelp: "The burst arrives at the start of the window. The window length sets Retry-After on rejected requests.",
    unprotected: "Without throttling",
    protected: "Server-side throttling",
    allForwarded: "The server forwards every request. Arrivals that do not fit within safe capacity still reach the backend and can overload it.",
    protectedFlow: "The server forwards up to safe capacity and rejects excess requests at the door.",
    forwarded: "Forwarded to backend",
    excess: "Arrivals beyond safe capacity",
    safeSlots: "Safe slots used",
    headroom: "Remaining backend slots",
    rejected: "Rejected before backend",
    start: "Start",
    ready: "Not started",
    replay: "Run again with the same settings",
    burst: (number: number) => `Burst ${number}`,
    caller: "Caller",
    flow: "Burst route",
    admission: "Admission boundary",
    passThrough: "No admission check",
    backend: "Backend API",
    rejectPath: "Rejected work",
    requests: (count: number) => `${count} requests`,
    noRejection: "Within capacity: no rejections and no Retry-After header.",
    retryAfter: (seconds: number) => `Minimum wait before retrying: ${seconds} s.`,
    seconds: (value: number) => `${value} s`,
    budget: (value: number) => `Same safe backend capacity in both lanes: ${value} requests per window`,
    tradeoff: "Reject excess work to protect admitted requests",
    explanation: "Rejecting excess requests at admission keeps backend load within a safe limit and reduces the risk of delays or timeouts for forwarded requests.",
    status: (forwarded: number, rejected: number) => `With throttling: ${forwarded} forwarded to backend, ${rejected} rejected.`,
  },
} satisfies Record<Language, unknown>;

const bursts = Array.from({ length: 16 }, (_, index) => index);
const capacities = Array.from({ length: 10 }, (_, index) => index + 1);
const windows = [1, 2, 5];
type ThrottlingText = typeof copy[Language];

function AdmissionFlow({ offered, forwarded, capacity, rejected, burst, text }: {
  offered: number;
  forwarded: number;
  capacity: number;
  rejected?: number;
  burst: number;
  text: ThrottlingText;
}) {
  const safe = Math.min(forwarded, capacity);
  const excess = forwarded - safe;
  const delivered = [{ count: safe, tone: "good" }, { count: excess, tone: "bad" }] as const;
  return (
    <figure className="throttling-flow" aria-label={text.flow} data-request-flow={rejected !== undefined ? "primary" : "baseline"}>
      <div className="throttling-node">
        <strong>{text.caller}</strong><span>{text.requests(offered)}</span>
        <RequestDots batches={[{ count: offered, tone: "neutral" }]} />
      </div>
      <RequestBatch key={`arrivals-${burst}`} batches={[{ count: offered, tone: "neutral" }]} />
      <div className={`throttling-node${rejected !== undefined ? " throttling-boundary" : ""}`}>
        <strong>{rejected === undefined ? text.passThrough : text.admission}</strong>
      </div>
      <div className={`throttling-branches${rejected !== undefined ? " throttling-fork" : ""}`}>
        <div className="throttling-branch">
          <RequestBatch key={`forwarded-${burst}`} stage={1} batches={delivered} />
          <div className="throttling-node">
            <strong>{text.backend}</strong><span>{text.forwarded}: {forwarded}</span>
            <span>{text.safeSlots}: {safe} / {capacity}</span>
            <RequestDots key={`safe-${burst}`} settleAfter={2} batches={[{ count: safe, tone: "good" }]} />
            {excess > 0 && <>
              <span className="bad">{text.excess}: {excess}</span>
              <RequestDots key={`excess-${burst}`} settleAfter={2} batches={[{ count: excess, tone: "bad" }]} />
            </>}
          </div>
        </div>
        {rejected !== undefined && (
          <div className="throttling-branch">
            <RequestBatch key={`rejected-${burst}`} stage={1} batches={[{ count: rejected, tone: "bad" }]} />
            <div className="throttling-node throttling-reject">
              <strong>{text.rejectPath}</strong><span>{text.requests(rejected)}{rejected > 0 && " · 429"}</span>
              <RequestDots key={`blocked-${burst}`} settleAfter={2} batches={[{ count: rejected, tone: "bad" }]} />
            </div>
          </div>
        )}
      </div>
    </figure>
  );
}

export function ThrottlingDemo({ language }: { language: Language }) {
  const text = copy[language];
  const [config, setConfig] = useState(defaultThrottlingConfig);
  const [burst, setBurst] = useState(0);
  const started = burst > 0;
  const offered = started ? config.offered : 0;
  const { capacity, unprotected, protected: guarded } = simulateThrottling({ ...config, offered });
  const { rejection } = guarded;
  const retryHeader = rejection && `Retry-After: ${rejection.retryAfter}`;
  const configure = (next: ThrottlingConfig) => {
    setConfig(next);
    setBurst(0);
  };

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
          <Label className="field">
            {text.window}
            <NativeSelect aria-describedby="throttling-window-help" value={config.windowSeconds}
              onChange={event => configure({ ...config, windowSeconds: Number(event.currentTarget.value) })}>
              {windows.map(seconds => <NativeSelectOption key={seconds} value={seconds}>{text.seconds(seconds)}</NativeSelectOption>)}
            </NativeSelect>
          </Label>
        </div>
        <p id="throttling-window-help" className="muted">{text.windowHelp}</p>
        <div className="button-row">
          <Button type="button" onClick={event => {
            revealRequestFlow(event.currentTarget);
            setBurst(current => current + 1);
          }}>{started ? text.replay : text.start}</Button>
          <strong>{started ? text.burst(burst) : text.ready}</strong>
        </div>
        <p className="sr-only" role="status">
          {started ? `${text.burst(burst)}. ${text.status(guarded.forwarded, rejection?.count ?? 0)}` : text.ready} {retryHeader}
        </p>
      </Card>
      <p className="muted">{text.budget(capacity)}</p>
      <div className="comparison">
        <Card as="section" className="panel lane throttling-lane">
          <h3>{text.unprotected}</h3>
          <p>{text.allForwarded}</p>
          <AdmissionFlow offered={offered} forwarded={unprotected.forwarded} capacity={capacity} burst={burst} text={text} />
          <dl className="metrics">
            <div><dt>{text.forwarded}</dt><dd>{unprotected.forwarded}</dd></div>
            <div><dt>{text.excess}</dt><dd>{unprotected.aboveCapacity}</dd></div>
          </dl>
        </Card>
        <Card as="section" className="panel lane throttling-lane">
          <h3>{text.protected}</h3>
          <p>{text.protectedFlow}</p>
          <AdmissionFlow offered={offered} forwarded={guarded.forwarded} capacity={capacity} rejected={rejection?.count ?? 0} burst={burst} text={text} />
          <dl className="metrics">
            <div><dt>{text.forwarded}</dt><dd>{guarded.forwarded}</dd></div>
            <div><dt>{text.headroom}</dt><dd>{guarded.unusedCapacity}</dd></div>
            <div><dt>{text.rejected}</dt><dd>{rejection?.count ?? 0}</dd></div>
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
