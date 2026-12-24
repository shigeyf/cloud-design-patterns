import { FlowParticles, routePath } from "../../simulation/FlowParticles";
import { IsometricNode } from "../../simulation/IsometricNode";
import { inventoryDown, notificationActive, stages } from "./model";
import type { ChoreographyConfig, LaneState, ServiceId, Stage } from "./model";
import type { ChoreographyText } from "./copy";

export const particleTiming = { duration: 1500, stagger: 220 };
const timingFor = (count: number) => ({
  ...particleTiming, stagger: Math.min(particleTiming.stagger, 900 / Math.max(1, count - 1)),
});

type Point = readonly [number, number];
type DiagramProps = { lane: LaneState; step: number; animate: boolean; config: ChoreographyConfig; text: ChoreographyText };

const busy = (lane: LaneState, stage: Stage) => lane.orders.filter(order => order.stage === stage && order.status === "working").length;
const serviceIds: readonly ServiceId[] = ["order", "payment", "inventory", "shipping", "notification"];
const controllerX: Record<Stage | "notification", number> = { payment: 70, inventory: 190, shipping: 310, notification: 430 };
const controllerRoute = (service: Stage | "notification"): readonly Point[] =>
  [[270, 125], [270, 193], [controllerX[service], 193], [controllerX[service], 272]];

function Service({ x, y, id, lane, down, added, subscribed = false, text }: {
  x: number; y: number; id: ServiceId; lane: LaneState; down: boolean; added: boolean; subscribed?: boolean; text: ChoreographyText;
}) {
  const placeholder = id === "notification" && !added;
  const isDown = id === "inventory" && down;
  const count = id === "order" || id === "notification" ? 0 : busy(lane, id);
  const caption = placeholder ? text.notAdded : isDown ? text.down : id === "notification" && subscribed ? text.subscribed : count > 0 ? text.processing(count) : "";
  return <g data-service={id} data-available={!placeholder} className={placeholder ? "choreo-placeholder" : undefined}>
    <ellipse className="choreo-shadow" cx={x} cy={y + 12} rx="43" ry="12" />
    <IsometricNode x={x} y={y} kind="server" scale={1.08} state={isDown ? "bad" : count > 0 ? "good" : id === "notification" && added ? "wait" : undefined} />
    <text x={x} y={y + 40} textAnchor="middle">{text.services[id]}</text>
    <text className={`diagram-caption${isDown ? " choreo-bad-text" : ""}`} x={x} y={y + 58} textAnchor="middle">{caption}</text>
  </g>;
}

export function ControllerDiagram({ lane, step, animate, config, text }: DiagramProps) {
  const { flow } = lane;
  const down = inventoryDown(step, config);
  const added = notificationActive(step, config);
  const rows = [...stages, "notification"] as const;
  return (
    <svg className="diagram choreo-scene" viewBox="0 0 500 400" aria-hidden="true" data-request-flow="baseline">
      <path className="route choreo-rail" d="M136 108 H222" />
      {rows.filter(row => row !== "notification" || added).map(row =>
        <path key={row} className={`route choreo-rail${row === "inventory" && flow.failed > 0 ? " failure-route" : ""}`}
          d={routePath(controllerRoute(row))} />)}
      <ellipse className="choreo-shadow" cx="90" cy="120" rx="43" ry="12" />
      <ellipse className="choreo-shadow" cx="270" cy="120" rx="43" ry="12" />
      <IsometricNode x={90} y={108} kind="caller" scale={1.08} />
      <IsometricNode x={270} y={108} kind="gateway" scale={1.08} state={lane.stopped > 0 ? "bad" : undefined} />
      <text x="90" y="148" textAnchor="middle">{text.client}</text>
      <text x="270" y="148" textAnchor="middle">{text.controller}</text>
      <text className="diagram-caption" x="270" y="166" textAnchor="middle">{text.managing(lane.orders.filter(order => order.status === "working" || order.status === "waiting").length)}</text>
      {(lane.changed > 0 || lane.stopped > 0) && <text className={`diagram-caption ${lane.changed > 0 ? "choreo-wait-text" : "choreo-bad-text"}`}
        x="270" y="183" textAnchor="middle">{lane.changed > 0 ? text.redeployed : text.stoppedCount(lane.stopped)}</text>}
      {rows.map(id => <Service key={id} x={controllerX[id]} y={330} id={id} lane={lane} down={down} added={added} text={text} />)}
      {animate && <g key={step}>
        <g data-flow="placed"><FlowParticles count={flow.placed} points={[[136, 108], [222, 108]]} tone="good" timing={timingFor(flow.placed)} /></g>
        {stages.map(stage => <g key={stage}>
          <g data-flow={`call-${stage}`}><FlowParticles count={flow.entered[stage]} points={controllerRoute(stage)} tone="good" timing={timingFor(flow.entered[stage])} /></g>
          <g data-flow={`reply-${stage}`}><FlowParticles count={flow.replied[stage]} points={controllerRoute(stage)} direction="response" tone="good" timing={timingFor(flow.replied[stage])} /></g>
        </g>)}
        <g data-flow="failure"><FlowParticles count={flow.failed} points={controllerRoute("inventory")} direction="response" tone="bad" timing={timingFor(flow.failed)} /></g>
        <g data-flow="notification"><FlowParticles count={flow.notified} points={controllerRoute("notification")} tone="good" timing={timingFor(flow.notified)} /></g>
        <g data-flow="notification-reply"><FlowParticles count={flow.notified} points={controllerRoute("notification")} direction="response" tone="good" timing={timingFor(flow.notified)} /></g>
      </g>}
    </svg>
  );
}

const busPort: Record<ServiceId, Point> = {
  order: [90, 130], payment: [250, 130], inventory: [410, 130], shipping: [170, 272], notification: [330, 272],
};
const busRow = 207;
const viaBus = (from: ServiceId, to: ServiceId): readonly Point[] =>
  [busPort[from], [busPort[from][0], busRow], [busPort[to][0], busRow], busPort[to]];

export function BusDiagram({ lane, step, animate, config, text }: DiagramProps) {
  const { flow } = lane;
  const down = inventoryDown(step, config);
  const added = notificationActive(step, config);
  const unsubscribed = flow.replied.shipping - flow.notified;
  return (
    <svg className="diagram choreo-scene" viewBox="0 0 500 400" aria-hidden="true" data-request-flow="primary">
      <path className="route choreo-rail" d="M6 108 H44" />
      {serviceIds.filter(id => id !== "notification" || added).map(id =>
        <path key={id} className="route choreo-rail" d={`M${busPort[id][0]} ${busPort[id][1]} V${busRow}`} />)}
      <g className="choreo-topic" data-bus="topic">
        <polygon className="choreo-topic-side" points="460,194 475,187 475,217 460,225" />
        <polygon className="choreo-topic-front" points="25,194 460,194 460,225 25,225" />
        <polygon className="choreo-topic-top" points="25,194 40,187 475,187 460,194" />
        <path className="choreo-topic-line" d="M39 202 H446" />
        <text x="250" y="220" textAnchor="middle">{text.bus}</text>
        {lane.waiting > 0 && <g data-waiting={lane.waiting}>
          <circle className="choreo-held" cx="410" cy="201" r="7" />
          <text className="diagram-caption choreo-wait-text" x="410" y="242" textAnchor="middle">{text.waitingCount(lane.waiting)}</text>
        </g>}
      </g>
      <text className="diagram-caption" x="8" y="90">{text.client}</text>
      {serviceIds.map((id, index) => {
        const [x] = busPort[id];
        return <Service key={id} x={x} y={index < 3 ? 108 : 330} id={id} lane={lane} down={down} added={added} subscribed text={text} />;
      })}
      {animate && <g key={step}>
        <g data-flow="placed"><FlowParticles count={flow.placed} points={[[6, 108], [44, 108]]} tone="good" timing={timingFor(flow.placed)} /></g>
        <g data-flow="order-to-payment"><FlowParticles count={flow.entered.payment} points={viaBus("order", "payment")} tone="good" timing={timingFor(flow.entered.payment)} /></g>
        <g data-flow="payment-to-inventory"><FlowParticles count={flow.entered.inventory}
          points={down ? [busPort.payment, [250, busRow], [410, busRow], [410, busRow]] : viaBus("payment", "inventory")}
          tone={down ? "wait" : "good"} timing={timingFor(flow.entered.inventory)} /></g>
        <g data-flow="inventory-to-shipping"><FlowParticles count={flow.entered.shipping} points={viaBus("inventory", "shipping")} tone="good" timing={timingFor(flow.entered.shipping)} /></g>
        <g data-flow="shipping-to-notification"><FlowParticles count={flow.notified} points={viaBus("shipping", "notification")} tone="good" timing={timingFor(flow.notified)} /></g>
        <g data-flow="unsubscribed"><FlowParticles count={unsubscribed} points={[busPort.shipping, [busPort.shipping[0], busRow]]} tone="good" timing={timingFor(unsubscribed)} /></g>
      </g>}
    </svg>
  );
}
