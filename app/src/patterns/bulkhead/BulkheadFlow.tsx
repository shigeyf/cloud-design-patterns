import type { CSSProperties } from "react";
import { IsometricBlock, IsometricNode } from "../../simulation/IsometricNode";
import { arrivalTime, workloads, type simulateBulkhead, type Workload } from "./model";

type Frame = ReturnType<typeof simulateBulkhead>["beforeArrival"];
const lanes = ["shared", "isolated"] as const;
const tones = { normal: "wait", critical: "good" } as const;
const sourceY = 91;
const entryX = 64;
const forkX = 111;
const queueX = 157;
const serverX = 309;
const stopX = { queue: 188, server: 275 };

type FlowText = {
  source: string;
  shared: string;
  isolated: string;
  normal: string;
  critical: string;
  dedicated: Record<Workload, string>;
  arrival: (time: number, workload: string, count: number) => string;
  route: (workload: string, pool: string) => string;
  notArrived: string;
  criticalState: (waiting: number, running: number) => string;
};

function Counter({ x, y, value, tone }: { x: number; y: number; value: string; tone?: Workload }) {
  return (
    <g className="bulkhead-counter" data-workload={tone} transform={`translate(${x} ${y})`}>
      <rect x={-15} y={-8} width={30} height={16} rx={8} />
      <text y={4}>{value}</text>
    </g>
  );
}

function Packet({ workload, count, y, from, to, split }: {
  workload: Workload;
  count: number;
  y: number;
  from: "source" | "queue";
  to: "queue" | "server";
  split?: boolean;
}) {
  const startX = from === "source" ? entryX : stopX.queue;
  const startY = from === "source" ? sourceY : y;
  const endX = stopX[to];
  const offset = split ? (to === "queue" ? 9 : -9) : 0;
  const motion = {
    "--bulkhead-start": `${startX - endX}px, ${startY - y}px`,
    "--bulkhead-turn": `${(from === "source" ? forkX : startX + (endX - startX) / 3) - endX}px, 0px`,
  } as CSSProperties;
  return (
    <g transform={`translate(${endX} ${y + offset})`}>
      <g className="bulkhead-packet" data-from={from} data-to={to} data-workload={workload} style={motion}>
        <Counter x={0} y={0} value={`×${count}`} tone={workload} />
      </g>
    </g>
  );
}

function LaneArt({ kind, frame }: { kind: typeof lanes[number]; frame: Frame }) {
  const lane = frame[kind];
  return (
    <svg viewBox="0 0 360 165" className="bulkhead-scene" aria-hidden="true" focusable="false">
      {kind === "isolated" && <path className="bulkhead-divider" d="M119 97h218l8-5H127z" />}
      {lane.utilization.map((pool, index) => {
        const dedicated = kind === "isolated" ? workloads[index] : undefined;
        const classes = dedicated ? [dedicated] : workloads;
        const y = dedicated === "normal" ? 56 : dedicated === "critical" ? 124 : sourceY;
        const queued = classes.filter(workload => lane.jobs[workload].waiting > 0);
        const active = classes.filter(workload => pool.slotJobs.some(job => job?.workload === workload));
        return (
          <g key={dedicated ?? "shared"} data-pool={dedicated ?? "shared"}>
            <path className="bulkhead-rail" d={`M${entryX} ${sourceY} L${forkX} ${y} H${serverX}`} />
            <path className="bulkhead-rail-arrow" d={`M246 ${y - 4} l5 4 -5 4`} />
            <IsometricNode x={queueX} y={y} kind="queue" scale={.65} state={queued.length ? "wait" : undefined} />
            <g className="bulkhead-deck" data-workload={dedicated} transform={`translate(${serverX} ${y})`}>
              <IsometricBlock u={-24} v={-26} z={0} width={48} depth={52} height={5} />
            </g>
            <IsometricNode x={serverX} y={y - 4} kind="server" scale={.72}
              state={active.length === 1 ? tones[active[0]] : undefined} />
            <Counter x={serverX} y={y + 22} value={`${pool.slots - pool.idle}/${pool.slots}`} tone={dedicated} />
            {queued.map((workload, i) => <Counter key={workload} x={queueX + (i - (queued.length - 1) / 2) * 32}
              y={y + 18} value={`×${lane.jobs[workload].waiting}`} tone={workload} />)}
            {classes.map(workload => {
              const starts = pool.slotJobs.filter(job => job?.workload === workload && job.start === frame.time).length;
              const arriving = frame.time === arrivalTime[workload];
              const waiting = arriving ? lane.jobs[workload].waiting : 0;
              return (
                <g key={`${workload}-${frame.time}`}>
                  {waiting > 0 && <Packet workload={workload} count={waiting} y={y} from="source" to="queue" split={starts > 0} />}
                  {starts > 0 && <Packet workload={workload} count={starts} y={y}
                    from={arriving ? "source" : "queue"} to="server" split={waiting > 0} />}
                </g>
              );
            })}
          </g>
        );
      })}
      <IsometricNode x={32} y={sourceY} kind="caller" scale={.75} />
    </svg>
  );
}

export function BulkheadFlow({ frame, arrivals, text }: { frame: Frame; arrivals: Record<Workload, number>; text: FlowText }) {
  return (
    <figure className="bulkhead-arrivals" data-request-flow>
      <figcaption className="bulkhead-flow-caption">
        <strong>{text.source}</strong>
        {workloads.map(workload => (
          <span key={workload} className={tones[workload]}
            aria-current={frame.time === arrivalTime[workload] && arrivals[workload] > 0 ? "step" : undefined}>
            {text.arrival(arrivalTime[workload], text[workload], arrivals[workload])}
          </span>
        ))}
      </figcaption>
      <div className="bulkhead-flow-grid">
        {lanes.map(kind => {
          const critical = frame[kind].jobs.critical;
          return (
            <div className="bulkhead-flow-lane" data-lane={kind} key={kind} role="group" aria-label={text[kind]}>
              <strong>{text[kind]}</strong>
              <div className="sr-only">
                {workloads.map(workload => (
                  <p key={workload}>{text.route(text[workload], kind === "shared" ? text.shared : text.dedicated[workload])}</p>
                ))}
              </div>
              <LaneArt kind={kind} frame={frame} />
              {kind === "isolated" && <div className="bulkhead-pool-key">
                {workloads.map(workload => <span key={workload} className={tones[workload]}>{text.dedicated[workload]}</span>)}
              </div>}
              <p className="bulkhead-flow-result" data-queued={critical.waiting > 0} data-running={critical.running > 0}>
                {text.critical}: {frame.time < arrivalTime.critical ? text.notArrived : text.criticalState(critical.waiting, critical.running)}
              </p>
            </div>
          );
        })}
      </div>
    </figure>
  );
}
