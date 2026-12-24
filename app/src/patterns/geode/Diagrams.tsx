import { IsometricNode } from "../../simulation/IsometricNode";
import type { GeodeCopy } from "./copy";
import { convergenceStep, writeStep } from "./model";
import type { GeodeConfig, Lane } from "./model";

type Point = readonly [number, number];
type DiagramProps = { lane: Lane; step: number; config: GeodeConfig; text: GeodeCopy; reducedMotion: boolean };

const rows = [80, 200, 320, 440] as const;
const userX = 52;
const backendX = 480;
const routerY = 260;
const pathFor = (points: readonly Point[]) => points.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ");

function Packet({ points, kind, failed, reducedMotion }: {
  points: readonly Point[];
  kind: "request" | "response" | "replication";
  failed?: boolean;
  reducedMotion: boolean;
}) {
  const path = pathFor(points);
  // A stationary marker keeps the active route legible when motion is disabled.
  const middle = points[Math.floor(points.length / 2)];
  return (
    <g className={`geo-packet geo-packet-${kind}${failed ? " geo-packet-failed" : ""}`}
      data-packet={kind} data-outcome={failed ? "failed" : "success"}
      transform={reducedMotion ? `translate(${middle[0]} ${middle[1]})` : undefined}>
      {!reducedMotion && <animateMotion path={path} dur="1.1s" repeatCount="indefinite" />}
      <circle r={kind === "replication" ? 5 : 6} />
      {kind === "response" && <path d={failed ? "M-2.5-2.5l5 5m0-5-5 5" : "M-3 0l2 2 4-4"} />}
      {kind === "replication" && <path d="M-2 0h4m-2-2v4" />}
    </g>
  );
}

function Scene({ lane, step, config, text, reducedMotion, multi }: DiagramProps & { multi: boolean }) {
  const started = lane.history.length > 0;
  const backendRows = multi ? rows : [routerY];
  const routes = lane.users.map((user, index): Point[] => {
    const targetY = user.target === null ? routerY : backendRows[user.target];
    return multi
      ? user.target === null
        ? [[94, rows[index] - 5], [225, routerY - 5]]
        : [[94, rows[index] - 5], [225, routerY - 5], [305, routerY - 5], [438, targetY - 5]]
      : [[94, rows[index] - 5], [215, routerY - 5], [438, routerY - 5]];
  });
  const winningWrite = lane.writes.at(-1);
  const replication = multi && config.scenario === "writes" && step >= writeStep && step < convergenceStep(config) && winningWrite
    ? lane.backends.flatMap((backend, index) => backend.value === winningWrite.value ? [] : [{
      target: index,
      points: [[530, rows[winningWrite.backend] - 5], [548, rows[winningWrite.backend] - 5], [548, rows[index] - 5], [530, rows[index] - 5]] as Point[],
    }])
    : [];
  return (
    <>
      <svg className="diagram geo-diagram" viewBox="0 0 560 505" aria-hidden="true"
        data-request-flow={multi ? "primary" : "baseline"}>
        {routes.map((points, index) => (
          <path key={index} className={`geo-route${started && lane.users[index].latency === null ? " geo-route-failed" : ""}`}
            d={pathFor(points)} data-route-user={index} data-route-target={started ? lane.users[index].target ?? "none" : "pending"} />
        ))}
        {multi && !started && lane.backends.map((_, index) => (
          <path key={index} className="geo-route geo-route-idle" d={pathFor([[305, routerY - 5], [438, rows[index] - 5]])} />
        ))}
        {replication.map(({ target, points }) => (
          <path key={target} className="geo-replication-route" data-replication-target={target} d={pathFor(points)} />
        ))}
        {rows.map((y, index) => (
          <g key={index}>
            <IsometricNode x={userX} y={y} kind="caller" scale={1.05} />
            <text className="geo-device-label" x={userX} y={y + 36} textAnchor="middle">{text.regions[index]}</text>
            <text className="geo-device-detail" x={userX} y={y + 52} textAnchor="middle">
              {started ? text.latencyText(lane.users[index].latency) : text.users}
            </text>
          </g>
        ))}
        {multi && <>
          <IsometricNode x={265} y={routerY} kind="gateway" scale={1.1} />
          <text className="geo-device-label" x="265" y={routerY + 36} textAnchor="middle">{text.router[0]}</text>
          <text className="geo-device-detail" x="265" y={routerY + 52} textAnchor="middle">{text.router[1]}</text>
        </>}
        {lane.backends.map((backend, index) => {
          const y = backendRows[index];
          return (
            <g key={index} data-backend={index} data-status={backend.down ? "down" : "up"} data-value={backend.value}>
              <IsometricNode x={backendX} y={y} kind="server" scale={1.2} state={backend.down ? "bad" : "good"} />
              <text className="geo-device-label" x={backendX} y={y + 38} textAnchor="middle">{text.regions[backend.region]}</text>
              <text className={`geo-device-detail${backend.down ? " geo-bad" : ""}`} x={backendX} y={y + 54} textAnchor="middle">
                {backend.down ? text.statuses.down : config.scenario === "writes"
                  ? text.valueText(text.valueNames[backend.value]) : text.requestsText(backend.requests)}
              </text>
            </g>
          );
        })}
        {started && <g key={step}>
          {routes.map((points, index) => (
            <g key={index} data-user-packets={index} data-target={lane.users[index].target ?? "none"}>
              <Packet points={points} kind="request" reducedMotion={reducedMotion} />
              <Packet points={[...points].reverse()} kind="response" failed={lane.users[index].latency === null} reducedMotion={reducedMotion} />
            </g>
          ))}
          {replication.map(({ target, points }) => <Packet key={target} points={points} kind="replication" reducedMotion={reducedMotion} />)}
        </g>}
      </svg>
      <p className="geo-legend">
        <span><i className="geo-legend-request" />{text.packetLegend[0]}</span>
        <span><i className="geo-legend-response" />{text.packetLegend[1]}</span>
        {multi && config.scenario === "writes" && <span><i className="geo-legend-replication" />{text.packetLegend[2]}</span>}
      </p>
    </>
  );
}

export function SingleDiagram(props: DiagramProps) {
  return <Scene {...props} multi={false} />;
}

export function GeodesDiagram(props: DiagramProps) {
  return <Scene {...props} multi />;
}
