import type { CSSProperties } from "react";
import { IsometricNode } from "../../simulation/IsometricNode";
import type { OutboxState } from "./model";

const routes = {
  commit: "M135 100 L235 100",
  committed: "M235 108 L135 108",
  dualPublish: "M85 125 L85 250 L235 250",
  dualFailure: "M235 258 L77 258 L77 125",
  read: "M335 100 L435 100",
  publish: "M485 125 L485 165 L285 165 L285 225",
  failure: "M293 225 L293 173 L493 173 L493 125",
  deliver: "M335 250 L435 250",
} as const;

type Route = keyof typeof routes;
type Packet = { route: Route; delay: number; tone: "request" | "response" | "bad" | "repeat"; order?: number };

function packets(state: OutboxState, outbox: boolean): Packet[] {
  const { last } = state;
  if (!last) return [];
  const result: Packet[] = [];
  if (last.step.order !== null) {
    result.push({ route: "commit", delay: 0, tone: "request", order: last.step.order });
    result.push({ route: "committed", delay: 500, tone: "response", order: last.step.order });
  }
  if (!outbox) {
    if (last.dual === "sent" || last.dual === "failed") {
      result.push({ route: "dualPublish", delay: 1000, tone: "request", order: last.step.order ?? undefined });
    }
    if (last.dual === "failed") result.push({ route: "dualFailure", delay: 1500, tone: "bad" });
    if (last.dual === "sent") result.push({ route: "deliver", delay: 1500, tone: "request", order: last.step.order ?? undefined });
    return result;
  }
  const { relay, sent, redelivered } = last.outbox;
  const reading = relay === "blocked" ? state.outbox.pending : sent;
  reading.forEach((order, index) => {
    const tone = redelivered.includes(order) ? "repeat" : "request";
    result.push({ route: "read", delay: 1000 + index * 75, tone, order });
    result.push({ route: "publish", delay: 1500 + index * 75, tone, order });
    if (relay !== "blocked") result.push({ route: "deliver", delay: 2000 + index * 75, tone, order });
  });
  if (relay === "blocked") result.push({ route: "failure", delay: 2000, tone: "bad" });
  return result;
}

export function OutboxScene({ state, outbox }: { state: OutboxState; outbox: boolean }) {
  const fault = state.last?.step.fault;
  const relay = state.last?.outbox.relay;
  const traffic = packets(state, outbox);
  return (
    <svg className="ot-scene" viewBox="0 0 570 300" aria-hidden="true" data-lane={outbox ? "outbox" : "dual"}>
      <path className="ot-ground" d="M20 115 L285 -12 L550 115 L285 278 Z" />
      <g className="ot-rails">
        <path d={routes.commit} /><path className="ot-return" d={routes.committed} />
        {outbox ? <><path d={routes.read} /><path d={routes.publish} /><path className="ot-return" d={routes.failure} /></>
          : <><path d={routes.dualPublish} /><path className="ot-return" d={routes.dualFailure} /></>}
        <path d={routes.deliver} />
      </g>
      <g className="ot-arrows">
        <path d="M183 94 l8 6 -8 6 M376 244 l8 6 -8 6" />
        {outbox ? <path d="M376 94 l8 6 -8 6 M387 159 l-8 6 8 6" /> : <path d="M144 244 l8 6 -8 6" />}
      </g>
      <IsometricNode x={85} y={100} scale={1.15} kind="caller" state={fault === "app-crash" ? "bad" : undefined} />
      <IsometricNode x={285} y={100} scale={1.15} kind="server" state={state.last?.step.order != null ? "good" : undefined} />
      {outbox && <IsometricNode x={485} y={100} scale={1.15} kind="gateway"
        state={relay === "unmarked" ? "bad" : relay === "blocked" ? "wait" : undefined} />}
      <IsometricNode x={285} y={250} scale={1.15} kind="queue" state={fault === "broker-down" ? "bad" : undefined} />
      <IsometricNode x={485} y={250} scale={1.15} kind="server" state={(outbox ? state.last?.outbox.sent.length : state.last?.dual === "sent") ? "good" : undefined} />
      {[[85, 100, 1], [285, 100, 2], ...(outbox ? [[485, 100, 3]] : []), [285, 250, outbox ? 4 : 3], [485, 250, outbox ? 5 : 4]].map(([x, y, number]) => (
        <g key={number} className="ot-number" transform={`translate(${x + 42} ${y + 22})`}>
          <circle r="13" /><text dy=".35em">{number}</text>
        </g>
      ))}
      <g key={state.step}>
        {traffic.map((packet, index) => (
          <g key={index} className={`ot-packet ot-packet-${packet.tone}`} data-route={packet.route}
            data-order={packet.order} style={{ offsetPath: `path('${routes[packet.route]}')`, animationDelay: `${packet.delay}ms` } as CSSProperties}>
            <circle r="9" /><circle className="ot-glint" cx="-3" cy="-3" r="2.5" />
          </g>
        ))}
      </g>
    </svg>
  );
}
