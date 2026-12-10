import { FlowParticles } from "../../simulation/FlowParticles";
import { inventoryDown, notificationActive, stages } from "./model";
import type { ChoreographyConfig, LaneState, ServiceId, Stage } from "./model";
import type { ChoreographyText } from "./copy";

export const particleTiming = { duration: 1500, stagger: 220 };

type Point = readonly [number, number];
type DiagramProps = { lane: LaneState; step: number; animate: boolean; config: ChoreographyConfig; text: ChoreographyText };

const busy = (lane: LaneState, stage: Stage) => lane.orders.filter(order => order.stage === stage && order.status === "working").length;

const controllerRows: Record<Stage | "notification", number> = { payment: 25, inventory: 75, shipping: 125, notification: 175 };
const controllerRoute = (service: Stage | "notification"): readonly Point[] =>
  [[290, 100], [320, 100], [320, controllerRows[service]], [350, controllerRows[service]]];
const reversed = (points: readonly Point[]) => [...points].reverse();

export function ControllerDiagram({ lane, step, animate, config, text }: DiagramProps) {
  const { flow } = lane;
  const down = inventoryDown(step, config);
  const added = notificationActive(step, config);
  const rows = [...stages, "notification"] as const;
  return (
    <svg className="diagram" viewBox="0 0 500 200" aria-hidden="true" data-request-flow="baseline">
      <path className="route" d="M100 100 H150 M141 94 L150 100 L141 106" />
      {rows.filter(row => row !== "notification" || added).map(row => {
        const y = controllerRows[row];
        const failing = row === "inventory" && flow.failed > 0;
        return (
          <g key={row}>
            <path className={`route${failing ? " failure-route" : ""}`} d={`M290 100 H320 V${y} H350 M341 ${y - 6} L350 ${y} L341 ${y + 6}`} />
            {failing && <path className="route failure-route" d={`M326 ${y - 6} l12 12 m0 -12 l-12 12`} />}
          </g>
        );
      })}
      <rect className="diagram-node" x="4" y="78" width="96" height="44" rx="8" />
      <text className="diagram-caption" x="52" y="105" textAnchor="middle">{text.client}</text>
      <rect className={`diagram-node choreo-controller${lane.stopped > 0 ? " choreo-stopped" : ""}`} x="150" y="60" width="140" height="80" rx="8" />
      <text x="220" y="84" textAnchor="middle">{text.controller}</text>
      <text className="diagram-caption" x="220" y="106" textAnchor="middle">{text.managing(lane.orders.filter(order => order.status === "working" || order.status === "waiting").length)}</text>
      {lane.changed > 0
        ? <text className="diagram-caption choreo-wait-text" x="220" y="126" textAnchor="middle">{text.redeployed}</text>
        : lane.stopped > 0 && <text className="diagram-caption choreo-bad-text" x="220" y="126" textAnchor="middle">{text.stoppedCount(lane.stopped)}</text>}
      {rows.map(row => {
        const y = controllerRows[row];
        const placeholder = row === "notification" && !added;
        const isDown = row === "inventory" && down;
        const count = row === "notification" ? 0 : busy(lane, row);
        const caption = placeholder ? text.notAdded : isDown ? text.down : count > 0 ? text.processing(count) : "";
        return (
          <g key={row}>
            <rect className={`diagram-node${isDown ? " choreo-down" : ""}${added && row === "notification" ? " choreo-new" : ""}${placeholder ? " choreo-placeholder" : ""}`}
              x="350" y={y - 19} width="144" height="38" rx="8" />
            <text className={placeholder ? "choreo-muted-text" : undefined} x="360" y={y + 6}>{text.services[row]}</text>
            <text className={`diagram-caption${isDown ? " choreo-bad-text" : ""}`} x="486" y={y + 5} textAnchor="end">{caption}</text>
          </g>
        );
      })}
      {animate && <g key={step}>
        <FlowParticles count={flow.placed} points={[[100, 100], [115, 100], [135, 100], [150, 100]]} tone="good" timing={particleTiming} />
        {stages.map(stage => (
          <g key={stage}>
            <FlowParticles count={flow.entered[stage]} points={controllerRoute(stage)} tone="good" timing={particleTiming} />
            <FlowParticles count={flow.replied[stage]} points={reversed(controllerRoute(stage))} tone="good" timing={particleTiming} />
          </g>
        ))}
        <FlowParticles count={flow.failed} points={controllerRoute("inventory")} tone="bad" timing={particleTiming} />
        <FlowParticles count={flow.notified} points={controllerRoute("notification")} tone="good" timing={particleTiming} />
      </g>}
    </svg>
  );
}

const busColumns: Record<ServiceId, number> = { order: 50, payment: 150, inventory: 250, shipping: 350, notification: 450 };
const busRow = 155;
const viaBus = (from: ServiceId, to: ServiceId): readonly Point[] =>
  [[busColumns[from], 96], [busColumns[from], busRow], [busColumns[to], busRow], [busColumns[to], 96]];
const serviceIds: readonly ServiceId[] = ["order", "payment", "inventory", "shipping", "notification"];

export function BusDiagram({ lane, step, animate, config, text }: DiagramProps) {
  const { flow } = lane;
  const down = inventoryDown(step, config);
  const added = notificationActive(step, config);
  const heldNext = inventoryDown(step + 1, config);
  const unsubscribed = flow.replied.shipping - flow.notified;
  return (
    <svg className="diagram choreo-bus" viewBox="0 0 500 200" aria-hidden="true" data-request-flow="primary">
      <text className="diagram-caption" x="50" y="18" textAnchor="middle">{text.client}</text>
      <path className="route" d="M50 24 V40 M44 32 L50 40 L56 32" />
      <rect className="diagram-queue" x="6" y="142" width="488" height="40" rx="8" />
      <text x="250" y="168" textAnchor="middle">{text.bus}</text>
      {serviceIds.filter(id => id !== "notification" || added).map(id => (
        <path key={id} className="route" d={`M${busColumns[id]} 96 V142`} />
      ))}
      {serviceIds.map((id, index) => {
        const placeholder = id === "notification" && !added;
        const isDown = id === "inventory" && down;
        const count = id === "order" || id === "notification" ? 0 : busy(lane, id);
        const caption = placeholder ? text.notAdded : isDown ? text.down : id === "notification" ? text.subscribed : count > 0 ? text.processing(count) : "";
        return (
          <g key={id}>
            <rect className={`diagram-node${isDown ? " choreo-down" : ""}${id === "notification" && added ? " choreo-new" : ""}${placeholder ? " choreo-placeholder" : ""}`}
              x={6 + index * 100} y="40" width="88" height="56" rx="8" />
            <text className={placeholder ? "choreo-muted-text" : undefined} x={busColumns[id]} y="65" textAnchor="middle">{text.services[id]}</text>
            <text className={`diagram-caption${isDown ? " choreo-bad-text" : ""}`} x={busColumns[id]} y="86" textAnchor="middle">{caption}</text>
          </g>
        );
      })}
      {lane.waiting > 0 && <text className="diagram-caption choreo-wait-text" x="258" y="124">{text.waitingCount(lane.waiting)}</text>}
      {animate && <g key={step}>
        <FlowParticles count={flow.placed} points={[[50, 24], [50, 40]]} tone="good" timing={particleTiming} />
        <FlowParticles count={flow.entered.payment} points={viaBus("order", "payment")} tone="good" timing={particleTiming} />
        <FlowParticles count={flow.entered.inventory} points={viaBus("payment", "inventory")} tone={heldNext ? "wait" : "good"} timing={particleTiming} />
        <FlowParticles count={flow.entered.shipping} points={viaBus("inventory", "shipping")} tone="good" timing={particleTiming} />
        <FlowParticles count={flow.notified} points={viaBus("shipping", "notification")} tone="good" timing={particleTiming} />
        <FlowParticles count={unsubscribed} points={[[350, 96], [350, busRow]]} tone="good" timing={particleTiming} />
      </g>}
    </svg>
  );
}
