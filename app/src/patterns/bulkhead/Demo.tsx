import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useEffect, useMemo, useState } from "react";
import type { Language } from "../../app/language";
import { RequestBatch } from "../../simulation/RequestBatch";
import { revealRequestFlow } from "../../simulation/revealRequestFlow";
import { arrivalTime, defaultBulkheadConfig, simulateBulkhead, totalSlots, workloads, type BulkheadConfig, type PoolSnapshot } from "./model";
import "./demo.css";

const copy = {
  ja: {
    scenario: "重いレポート生成（通常処理）が集中しても、注文確定（重要処理）を待たせたくない場面です。専用枠を設けると、レポートが注文用の枠を使い切ることはありません。",
    instructions: "通常処理が先に、重要処理はその1秒後に到着します。共用プールでは到着順に空き枠を使い、すでに実行中の処理は中断しません。専用プールでは重要処理の枠を最初から確保します。",
    normal: "通常処理",
    critical: "重要処理",
    arrivals: "到着件数",
    arrived: "到着済み",
    duration: "1 件が枠を使う時間",
    reserved: "重要処理の専用枠",
    start: "開始（0 秒）",
    next: "1 秒進める",
    play: "自動再生",
    pause: "一時停止",
    reset: "開始時点に戻す",
    ready: "到着前",
    notArrived: "未到着",
    source: "リクエスト元",
    dedicated: { normal: "通常処理の専用枠", critical: "重要処理の専用枠" },
    route: (workload: string, pool: string) => `${workload} → ${pool}`,
    arrival: (time: number, workload: string, count: number) => `t=${time} 秒：${workload} ${count} 件`,
    criticalState: (waiting: number, running: number) => `${waiting} 件待ち・${running} 件処理中`,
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
    instructions: "Normal work arrives first; critical work arrives one second later. The shared pool assigns free slots in arrival order without interrupting running jobs. The bulkhead reserves slots for critical work from the start.",
    normal: "Normal work",
    critical: "Critical work",
    arrivals: "Arrivals",
    arrived: "Arrived",
    duration: "Slot time per job",
    reserved: "Reserved critical slots",
    start: "Start (0 s)",
    next: "Advance 1 second",
    play: "Play automatically",
    pause: "Pause",
    reset: "Back to start",
    ready: "Before arrivals",
    notArrived: "Not yet arrived",
    source: "Request source",
    dedicated: { normal: "Normal pool", critical: "Critical pool" },
    route: (workload: string, pool: string) => `${workload} → ${pool}`,
    arrival: (time: number, workload: string, count: number) => `t=${time} s: ${count} ${workload.toLowerCase()} requests`,
    criticalState: (waiting: number, running: number) => `${waiting} queued · ${running} running`,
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
const poolKinds = ["shared", "isolated"] as const;
const workloadTones = { normal: "wait", critical: "good" } as const;
type BulkheadText = typeof copy[Language];

function Slots({ pool, time, text }: { pool: PoolSnapshot; time: number; text: BulkheadText }) {
  return (
    <figure>
      <figcaption>{text.capacity(pool.slots, pool.idle)}</figcaption>
      <ol className="bulkhead-slots" role="list" aria-label={text.slotUsage}>
        {pool.slotJobs.map((job, index) => (
          <li
            key={`${index}-${job?.workload}-${job?.number}`}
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

function Arrivals({ arrivals, time, critical, text }: {
  arrivals: BulkheadConfig["arrivals"];
  time: number;
  critical: Record<"shared" | "isolated", { waiting: number; running: number }>;
  text: BulkheadText;
}) {
  return (
    <figure className="bulkhead-arrivals" data-request-flow>
      <figcaption className="bulkhead-flow-node">{text.source}</figcaption>
      <div className="bulkhead-flow-grid">
        {poolKinds.flatMap(kind => workloads.map(workload => {
          const tone = workloadTones[workload];
          const active = time === arrivalTime[workload] && arrivals[workload] > 0;
          const destination = kind === "shared" ? text.shared : text.dedicated[workload];
          return (
            <div key={`${kind}-${workload}`} className={`bulkhead-arrival-track ${tone}`}
              role="group" aria-label={text.route(text[workload], destination)} aria-current={active ? "step" : undefined}>
              <span>
                <strong>{text[workload]}</strong>
                <small>{text.seconds(arrivalTime[workload])} · {text.jobs(arrivals[workload])}</small>
              </span>
              <RequestBatch batches={[{ count: active ? arrivals[workload] : 0, tone }]} />
            </div>
          );
        }))}
        <div className="bulkhead-flow-node bulkhead-flow-side">{text.shared}</div>
        <div className="bulkhead-dedicated-pools bulkhead-flow-side" role="group" aria-label={text.isolated}>
          {workloads.map(workload => (
            <div className={`bulkhead-flow-node ${workloadTones[workload]}`} key={workload}>{text.dedicated[workload]}</div>
          ))}
          <strong>{text.isolated}</strong>
        </div>
        {poolKinds.map(kind => (
          <div className="bulkhead-arrival-result bulkhead-flow-side" key={kind}>
            <span>{text.critical}: {time < arrivalTime.critical
              ? text.notArrived
              : text.criticalState(critical[kind].waiting, critical[kind].running)}</span>
          </div>
        ))}
      </div>
    </figure>
  );
}

export function BulkheadDemo({ language }: { language: Language }) {
  const text = copy[language];
  const [config, setConfig] = useState(defaultBulkheadConfig);
  const [second, setSecond] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const { beforeArrival, frames } = useMemo(() => simulateBulkhead(config), [config]);
  const { time, shared, isolated } = second < 0 ? beforeArrival : frames[second];
  const finalSecond = frames.length - 1;
  const finished = second === finalSecond;

  useEffect(() => {
    if (!playing || finished) return;
    const timer = window.setTimeout(() => {
      setSecond(second + 1);
      if (second + 1 === finalSecond) setPlaying(false);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [finalSecond, finished, playing, second]);

  const reset = () => {
    setPlaying(false);
    setSecond(-1);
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
      </Card>
      <Card className="panel bulkhead-playback">
        <div className="button-row">
          <Button type="button" disabled={finished} onClick={event => {
            if (!playing) {
              revealRequestFlow(event.currentTarget);
              if (second < 0) setSecond(0);
            }
            setPlaying(!playing && finalSecond > Math.max(second, 0));
          }}>{playing ? text.pause : text.play}</Button>
          <Button variant="outline" type="button" disabled={playing || finished} onClick={event => {
            revealRequestFlow(event.currentTarget);
            setSecond(second + 1);
          }}>{second < 0 ? text.start : text.next}</Button>
          <Button variant="outline" type="button" onClick={reset}>{text.reset}</Button>
          <strong>{second < 0 ? text.ready : text.time(time)}</strong>
        </div>
        <Arrivals arrivals={config.arrivals} time={time} text={text}
          critical={{ shared: shared.jobs.critical, isolated: isolated.jobs.critical }} />
        {finished && <p>{text.done}</p>}
        <p className="sr-only" role="status">{second < 0 ? text.ready : <>
          {workloads.filter(workload => arrivalTime[workload] === time).map(workload =>
            text.arrival(time, text[workload], config.arrivals[workload])).join(" ")}{" "}
          {text.status(time, shared.jobs.critical.waiting, isolated.jobs.critical.waiting)} {finished && text.done}
        </>}</p>
      </Card>
      <p className="muted">{text.budget(totalSlots)}</p>
      <div className="comparison">
        {poolKinds.map(kind => {
          const lane = kind === "shared" ? shared : isolated;
          const sharedPool = lane.utilization.length === 1 ? lane.utilization[0] : null;
          return (
            <Card as="section" className="panel lane" key={kind}>
              <h3>{text[kind]}</h3>
              {sharedPool && <Slots pool={sharedPool} time={time} text={text} />}
              {workloads.map((workload, index) => {
                const pool = sharedPool ? null : lane.utilization[index];
                const count = lane.jobs[workload];
                return (
                  <div className="lane bulkhead-workload" key={workload}>
                    <h4>{text[workload]}</h4>
                    {pool && <Slots pool={pool} time={time} text={text} />}
                    <dl className="metrics">
                      <div><dt>{text.arrived}</dt><dd>{text.jobs(count.arrived)}</dd></div>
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
