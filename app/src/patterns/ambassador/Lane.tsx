import { Card } from "@/components/ui/card";
import type { CSSProperties } from "react";
import type { AmbassadorCopy } from "./copy";
import { totals } from "./model";
import type { Attempt, CallRecord, Lane } from "./model";

type Tone = "good" | "bad";

const toneOf = (status: number): Tone => status === 200 ? "good" : "bad";

function Dot({ at, tone, back }: { at: number; tone?: Tone; back?: boolean }) {
  return <i className={`ambassador-dot${back ? " ambassador-dot-back" : ""}${tone ? ` ${tone}` : ""}`} style={{ "--n": at } as CSSProperties} />;
}

function logLine(call: number, attempts: readonly Attempt[], index: number) {
  const { number, status } = attempts[index];
  const next = attempts[index + 1];
  const tail = status === 200 ? "" : next ? ` retry_in=${next.backoff}` : " give_up";
  return `call=${call} attempt=${number} status=${status}${tail}`;
}

function Flow({ lane, last, step, text }: { lane: Lane; last?: CallRecord; step: number; text: AmbassadorCopy }) {
  const guarded = lane === "ambassador";
  const attempts = last?.[lane].attempts ?? [];
  const final = attempts.at(-1);
  const key = (name: string, index: number) => `${step}-${name}-${index}`;
  return (
    <div className="ambassador-flow" data-request-flow={guarded ? "primary" : "baseline"}>
      <div className={`ambassador-route ambassador-route-${lane}`}>
        {guarded && <>
          <span className="ambassador-host" aria-hidden="true" />
          <span className="ambassador-host-label">{text.host}</span>
        </>}
        <span className="ambassador-node ambassador-app"><span>{text.app}</span><small>{text.appNote}</small></span>
        <span className="ambassador-track ambassador-track-first" aria-hidden="true">
          {final && <>
            <Dot key={key("out", 0)} at={0} />
            <Dot key={key("back", 0)} at={guarded ? 1 + 2 * attempts.length : 1} tone={toneOf(final.status)} back />
          </>}
        </span>
        {guarded && <>
          <span className="ambassador-node ambassador-proxy"><span>{text.ambassador}</span><small>{text.ambassadorNote}</small></span>
          <span className="ambassador-track ambassador-track-second" aria-hidden="true">
            {attempts.flatMap(({ number, status }, index) => [
              <Dot key={key("remote-out", number)} at={1 + 2 * index} />,
              <Dot key={key("remote-back", number)} at={2 + 2 * index} tone={toneOf(status)} back />,
            ])}
          </span>
        </>}
        <span className="ambassador-node ambassador-remote"><span>{text.remote}</span></span>
      </div>
    </div>
  );
}

export function AmbassadorLane({ lane, calls, step, text }: {
  lane: Lane;
  calls: readonly CallRecord[];
  step: number;
  text: AmbassadorCopy;
}) {
  const guarded = lane === "ambassador";
  const last = calls.at(-1);
  const result = last?.[lane];
  const status = result?.attempts.at(-1)?.status;
  const sums = totals(calls, lane);
  const metrics = [
    ["failedCalls", sums.failedCalls, sums.failedCalls > 0 ? "bad" : undefined],
    ["remoteAttempts", sums.remoteAttempts, undefined],
    ["logRecords", sums.logRecords, undefined],
    ["wait", sums.wait, undefined],
  ] as const;
  return (
    <Card as="section" className="panel lane ambassador-lane" aria-label={guarded ? text.guarded : text.direct}>
      <h3>{guarded ? text.guarded : text.direct}</h3>
      <p className="muted">{guarded ? text.guardedNote : text.directNote}</p>
      <Flow lane={lane} last={last} step={step} text={text} />
      <p className="ambassador-outcome">
        {last && result && status !== undefined
          ? <>{text.result(last.call)}: <strong className={result.outcome === "success" ? "good" : "bad"}>
            {result.outcome === "success" ? text.succeeded : text.failed} ({status})</strong></>
          : <span className="muted">{text.notSent}</span>}
      </p>
      <dl className="metrics">
        {metrics.map(([key, value, tone]) => (
          <div key={key}><dt>{text.metrics[key]}</dt><dd className={tone}>{value}</dd></div>
        ))}
      </dl>
      {calls.length > 0 && (
        <ol className="ambassador-calls" aria-label={text.history}>
          {calls.map(({ call, ...record }) => {
            const { attempts, outcome } = record[lane];
            return (
              <li key={call}>
                <div className="ambassador-call-head">
                  <strong>{text.call(call)}</strong>
                  <span className={outcome === "success" ? "good" : "bad"}>
                    {outcome === "success" ? text.succeeded : text.failed} ({attempts.at(-1)?.status})
                  </span>
                </div>
                {guarded
                  ? <ol className="ambassador-log" aria-label={text.logLabel}>
                    {attempts.map(({ number }, index) => (
                      <li key={number} style={{ "--n": 2 + 2 * index } as CSSProperties}><code>{logLine(call, attempts, index)}</code></li>
                    ))}
                  </ol>
                  : <p className="muted">{text.noLog}</p>}
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
