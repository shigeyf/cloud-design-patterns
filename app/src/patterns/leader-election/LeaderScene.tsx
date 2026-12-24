import { FlowParticles } from "../../simulation/FlowParticles";
import { IsometricNode } from "../../simulation/IsometricNode";
import type { LeaderCopy } from "./copy";
import { instanceNames } from "./model";
import type { Lane, LaneKind, Lease } from "./model";

type Point = readonly [number, number];
const instanceY = [75, 205, 335] as const;
const leaseY = 100;
const targetY = 300;

function Route({ points, active, channel, response, reducedMotion, problem = false }: {
  points: readonly [Point, Point, Point, Point];
  active: boolean;
  channel: "lease" | "work";
  response?: "good" | "bad";
  reducedMotion: boolean;
  problem?: boolean;
}) {
  const path = points.map((point, index) => `${index ? "L" : "M"}${point.join(" ")}`).join(" ");
  return (
    <g data-channel={channel} data-active={active} data-problem={problem}>
      <path className={`le-route le-route-${channel}`} d={path} />
      {active && !reducedMotion && <>
        <g className="le-request"><FlowParticles points={points} tone={problem ? "bad" : channel === "lease" ? "wait" : "good"} /></g>
        {response && <g className="le-response" data-result={response}>
          <FlowParticles points={[...points].reverse()} tone={response} />
        </g>}
      </>}
    </g>
  );
}

export function LeaderScene({ kind, lane, lease, step, text, reducedMotion }: {
  kind: LaneKind;
  lane: Lane;
  lease?: Lease;
  step: number;
  text: LeaderCopy;
  reducedMotion: boolean;
}) {
  const executors = lane.instances.flatMap((instance, index) => instance.executed ? [index] : []);
  const targetState = executors.length === 0 ? "stopped" : executors.length > 1 ? "duplicate" : "ok";
  const expired = lease !== undefined && lease.holder !== null && step >= lease.expiresAt;
  const names = executors.map(index => instanceNames[index]).join(" + ");

  return (
    <svg className="diagram le-diagram" viewBox="0 0 400 410" aria-hidden="true" data-request-flow={kind === "election" ? "primary" : "baseline"}>
      <g key={step}>
        {lane.instances.map((instance, index) => {
          const y = instanceY[index];
          const work: [Point, Point, Point, Point] = [[102, y], [200 + index * 12, y], [200 + index * 12, targetY], [286, targetY]];
          const election: [Point, Point, Point, Point] = [[102, y], [140 + index * 12, y], [140 + index * 12, leaseY], [286, leaseY]];
          const action = instance.lease;
          const requested = action === "acquired" || action === "renewed" || action === "refused" || action === "lost";
          return <g key={index}>
            {lease && <Route points={election} channel="lease" active={requested} reducedMotion={reducedMotion}
              response={action === "refused" || action === "lost" ? "bad" : "good"} />}
            <Route points={work} channel="work" active={instance.executed} reducedMotion={reducedMotion}
              problem={instance.role === "stale" || executors.length > 1} />
          </g>;
        })}
      </g>
      {lane.instances.map((instance, index) => {
        const state = instance.health !== "up" || instance.role === "stale" ? "bad" : instance.executed ? "good" : undefined;
        const y = instanceY[index];
        return <g key={index} data-instance={instanceNames[index]} data-health={instance.health} data-role={instance.role}>
          <IsometricNode x={58} y={y} kind="server" state={state} />
          <text x="58" y={y + 28} textAnchor="middle">{text.instance(instanceNames[index])}</text>
          <text className="diagram-caption" x="58" y={y + 43} textAnchor="middle">{text.health[instance.health]}</text>
          <text className="diagram-caption le-role" x="58" y={y + 58} textAnchor="middle">{text.roles[instance.role]}</text>
        </g>;
      })}
      {lease && <g data-lease={expired ? "expired" : lease.holder === null ? "empty" : "held"}>
        <IsometricNode x={330} y={leaseY} kind="gateway" state={expired ? "bad" : "wait"} />
        <text x="330" y={leaseY + 28} textAnchor="middle">{text.lease.title}</text>
        <text className="diagram-caption" x="330" y={leaseY + 43} textAnchor="middle">
          {lease.holder === null ? text.lease.none : text.lease.holder(instanceNames[lease.holder])}
        </text>
        <text className="diagram-caption" x="330" y={leaseY + 58} textAnchor="middle">
          {lease.holder === null ? "" : expired ? text.lease.expired : text.lease.expires(lease.expiresAt)}
        </text>
      </g>}
      <g data-target={targetState}>
        <IsometricNode x={330} y={targetY} kind="server" state={step > 0 ? targetState === "ok" ? "good" : "bad" : undefined} />
        <text x="330" y={targetY + 28} textAnchor="middle">{text.target.title}</text>
        <text className="diagram-caption" x="330" y={targetY + 43} textAnchor="middle">
          {executors.length === 0 ? text.target.none : text.target.by(names)}
        </text>
        <text className="diagram-caption le-role" x="330" y={targetY + 58} textAnchor="middle">
          {step > 0 && text.target.states[targetState]}
        </text>
      </g>
    </svg>
  );
}
