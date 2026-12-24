import { Card } from "@/components/ui/card";
import type { CSSProperties } from "react";
import type { AmbassadorCopy } from "./copy";
import { totals } from "./model";
import type { Attempt, CallRecord, Lane } from "./model";
import { AmbassadorScene } from "./Scene";

function logLine(call: number, attempts: readonly Attempt[], index: number) {
  const { number, status } = attempts[index];
  const next = attempts[index + 1];
  const tail = status === 200 ? "" : next ? ` retry_in=${next.backoff}` : " give_up";
  return `call=${call} attempt=${number} status=${status}${tail}`;
}

export function AmbassadorLane({ lane, calls, step, text, reducedMotion }: {
  lane: Lane;
  calls: readonly CallRecord[];
  step: number;
  text: AmbassadorCopy;
  reducedMotion: boolean;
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
      <AmbassadorScene lane={lane} last={last} step={step} text={text} reducedMotion={reducedMotion} />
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
