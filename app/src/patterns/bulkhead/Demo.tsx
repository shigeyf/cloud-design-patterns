import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useState } from "react";
import type { Language } from "../../app/language";
import { defaultBulkheadConfig, simulateBulkhead, totalSlots, workloads, type BulkheadConfig, type PoolSnapshot } from "./model";
import "./demo.css";

const copy = {
  ja: {
    scenario: "重いレポート生成（通常処理）が集中しても、注文確定（重要処理）を待たせたくない場面です。専用枠を設けると、レポートが注文用の枠を使い切ることはありません。",
    instructions: "左右に同じ件数が 0 秒に到着します。共用プールでは通常処理が先に並び、バルクヘッドでは処理の種類ごとに枠を割り当てます。初期表示は到着・割り当て直後です。",
    normal: "通常処理",
    critical: "重要処理",
    arrivals: "到着件数",
    duration: "1 件が枠を使う時間",
    reserved: "重要処理の専用枠",
    next: "1 秒進める",
    reset: "開始時点に戻す",
    done: "両方のレーンで今回は全件完了しました。",
    shared: "共用プール",
    isolated: "バルクヘッド（専用プール）",
    waiting: "順番待ち",
    running: "処理中",
    completed: "完了",
    idle: "空き",
    slot: (index: number) => `枠 ${index}`,
    slotUsage: "処理用の枠",
    wait: "累計の待ち",
    time: (value: number) => `経過: ${value} 秒`,
    seconds: (value: number) => `${value} 秒`,
    jobs: (value: number) => `${value} 件`,
    requestSeconds: (value: number) => `${value} 件・秒`,
    capacity: (slots: number, idle: number) => `${slots} 枠のうち ${idle} 枠が空き`,
    budget: (value: number) => `合計 ${value} 枠ずつで比較`,
    tradeoff: "待ち時間と専用枠のコスト",
    explanation: "順番待ちの時間を全件分足した値が「累計の待ち」です（処理時間は含みません）。専用枠は貸し借りできないので、片方に空きがあっても、もう片方は待つことがあります。",
    status: (time: number, shared: number, isolated: number) => `${time} 秒。重要処理の順番待ち: 共用 ${shared} 件、専用 ${isolated} 件。`,
  },
  en: {
    scenario: "A flood of long-running reports (normal work) should not delay order confirmation (critical work). Dedicated slots prevent reports from taking up all the capacity available to orders.",
    instructions: "The same jobs arrive in both lanes at 0 seconds. Normal jobs are first in line in the shared pool; the bulkhead assigns slots separately by work type. The initial view shows jobs just after arrival and assignment.",
    normal: "Normal work",
    critical: "Critical work",
    arrivals: "Arrivals",
    duration: "Slot time per job",
    reserved: "Reserved critical slots",
    next: "Advance 1 second",
    reset: "Back to start",
    done: "All jobs have finished in both lanes.",
    shared: "Shared pool",
    isolated: "Bulkhead (separate pools)",
    waiting: "Queued",
    running: "Running",
    completed: "Completed",
    idle: "Idle",
    slot: (index: number) => `Slot ${index}`,
    slotUsage: "Processing slots",
    wait: "Total queue wait",
    time: (value: number) => `Elapsed: ${value} s`,
    seconds: (value: number) => `${value} s`,
    jobs: (value: number) => `${value}`,
    requestSeconds: (value: number) => `${value} job·s`,
    capacity: (slots: number, idle: number) => `${idle} of ${slots} slots idle`,
    budget: (value: number) => `Same ${value}-slot budget per lane`,
    tradeoff: "Queue wait and the cost of reservations",
    explanation: "Total queue wait adds up how long all jobs have waited so far, excluding processing time. Dedicated pools cannot borrow slots, so one pool can have idle slots while the other has a queue.",
    status: (time: number, shared: number, isolated: number) => `${time} s. Critical jobs queued: ${shared} in the shared pool, ${isolated} with isolation.`,
  },
} satisfies Record<Language, unknown>;

const durations = [1, 3];
const arrivalCounts = Array.from({ length: 13 }, (_, index) => index);
const reservations = Array.from({ length: totalSlots - 1 }, (_, index) => index + 1);
type BulkheadText = typeof copy[Language];

function Slots({ pool, time, run, text }: { pool: PoolSnapshot; time: number; run: number; text: BulkheadText }) {
  return (
    <figure>
      <figcaption>{text.capacity(pool.slots, pool.idle)}</figcaption>
      <ol className="bulkhead-slots" role="list" aria-label={text.slotUsage}>
        {pool.slotJobs.map((job, index) => (
          <li
            key={`${index}-${run}-${job?.workload}-${job?.number}`}
            className={`bulkhead-slot bulkhead-slot-${job?.workload ?? "idle"}${job?.start === time ? " bulkhead-slot-started" : ""}`}
          >
            <small>{text.slot(index + 1)}</small>
            <span>{job ? text[job.workload] : text.idle}</span>
          </li>
        ))}
      </ol>
    </figure>
  );
}

export function BulkheadDemo({ language }: { language: Language }) {
  const text = copy[language];
  const [config, setConfig] = useState(defaultBulkheadConfig);
  const [second, setSecond] = useState(0);
  const [run, setRun] = useState(0);
  const frames = simulateBulkhead(config);
  const { time, shared, isolated } = frames[second];
  const finished = second === frames.length - 1;
  const reset = () => {
    setSecond(0);
    setRun(current => current + 1);
  };
  const configure = (next: BulkheadConfig) => {
    setConfig(next);
    reset();
  };

  return (
    <div className="demo bulkhead-learning">
      <Card className="panel settings">
        <p>{text.scenario}</p>
        <p>{text.instructions}</p>
        <div className="field-grid">
          {workloads.map(workload => (
            <Label className="field" key={`${workload}-arrivals`}>
              {text[workload]}: {text.arrivals}
              <NativeSelect value={config.arrivals[workload]} onChange={event => configure({
                ...config, arrivals: { ...config.arrivals, [workload]: Number(event.currentTarget.value) },
              })}>
                {arrivalCounts.map(count => <NativeSelectOption key={count}>{count}</NativeSelectOption>)}
              </NativeSelect>
            </Label>
          ))}
          {workloads.map(workload => (
            <Label className="field" key={`${workload}-duration`}>
              {text[workload]}: {text.duration}
              <NativeSelect value={config.duration[workload]} onChange={event => configure({
                ...config, duration: { ...config.duration, [workload]: Number(event.currentTarget.value) },
              })}>
                {durations.map(duration => <NativeSelectOption key={duration} value={duration}>{text.seconds(duration)}</NativeSelectOption>)}
              </NativeSelect>
            </Label>
          ))}
          <Label className="field">
            {text.reserved}
            <NativeSelect value={config.criticalSlots} onChange={event => configure({ ...config, criticalSlots: Number(event.currentTarget.value) })}>
              {reservations.map(slots => <NativeSelectOption key={slots}>{slots}</NativeSelectOption>)}
            </NativeSelect>
          </Label>
        </div>
        <div className="button-row">
          <Button type="button" disabled={finished} onClick={() => setSecond(current => Math.min(current + 1, frames.length - 1))}>{text.next}</Button>
          <Button variant="outline" type="button" onClick={reset}>{text.reset}</Button>
          <strong>{text.time(time)}</strong>
        </div>
        {finished && <p>{text.done}</p>}
        <p className="sr-only" role="status">{text.status(time, shared.jobs.critical.waiting, isolated.jobs.critical.waiting)} {finished && text.done}</p>
      </Card>
      <p className="muted">{text.budget(totalSlots)}</p>
      <div className="comparison">
        {(["shared", "isolated"] as const).map(kind => {
          const lane = kind === "shared" ? shared : isolated;
          const sharedPool = lane.utilization.length === 1 ? lane.utilization[0] : null;
          return (
            <Card as="section" className="panel lane" key={kind}>
              <h3>{text[kind]}</h3>
              {sharedPool && <Slots pool={sharedPool} time={time} run={run} text={text} />}
              {workloads.map((workload, index) => {
                const pool = sharedPool ? null : lane.utilization[index];
                const count = lane.jobs[workload];
                return (
                  <div className="lane bulkhead-workload" key={workload}>
                    <h4>{text[workload]}</h4>
                    {pool && <Slots pool={pool} time={time} run={run} text={text} />}
                    <dl className="metrics">
                      <div><dt>{text.arrivals}</dt><dd>{text.jobs(config.arrivals[workload])}</dd></div>
                      <div><dt>{text.waiting}</dt><dd>{text.jobs(count.waiting)}</dd></div>
                      <div><dt>{text.running}</dt><dd>{count.running}</dd></div>
                      <div><dt>{text.completed}</dt><dd>{count.completed}</dd></div>
                      <div><dt>{text.wait}</dt><dd>{text.requestSeconds(count.queueWait)}</dd></div>
                    </dl>
                  </div>
                );
              })}
            </Card>
          );
        })}
      </div>
      <Card as="section" className="panel observation">
        <h3>{text.tradeoff}</h3>
        <p>{text.explanation}</p>
      </Card>
    </div>
  );
}
