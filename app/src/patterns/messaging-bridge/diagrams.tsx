import { FlowParticles } from "../../simulation/FlowParticles";
import { bridgeDown, destinationDown } from "./model";
import type { BridgeConfig, BridgeLane, DirectLane } from "./model";
import type { BridgeText } from "./copy";

export const particleTiming = { duration: 1500, stagger: 220 };

type Point = readonly [number, number];
type DiagramProps<Lane> = { lane: Lane; step: number; animate: boolean; config: BridgeConfig; text: BridgeText };

const arrival: readonly Point[] = [[71, 24], [71, 56]];
const toReceiver: readonly Point[] = [[322, 100], [364, 100], [429, 100], [429, 166]];

function Endpoints({ text, pending, destinationHalted }: { text: BridgeText; pending: number; destinationHalted: boolean }) {
  return (
    <>
      <text className="diagram-caption" x="71" y="16" textAnchor="middle">{text.sender}</text>
      <path className="route" d="M71 24 V56 M65 48 L71 56 L77 48" />
      <rect className="diagram-queue" x="6" y="56" width="130" height="88" rx="8" />
      <text x="71" y="82" textAnchor="middle">{text.broker}</text>
      <text className="diagram-caption" x="71" y="102" textAnchor="middle">{text.xml}</text>
      {pending > 0 && <text className="diagram-caption bridge-wait-text" x="71" y="128" textAnchor="middle">{text.waiting(pending)}</text>}
      <rect className={`diagram-node${destinationHalted ? " bridge-down" : ""}`} x="364" y="56" width="130" height="88" rx="8" />
      <text x="429" y="82" textAnchor="middle">{text.destination}</text>
      <text className="diagram-caption" x="429" y="102" textAnchor="middle">{text.json}</text>
      {destinationHalted && <text className="diagram-caption bridge-bad-text" x="429" y="128" textAnchor="middle">{text.down}</text>}
      <path className="route" d="M429 144 V166 M423 158 L429 166 L435 158" />
      <text className="diagram-caption" x="429" y="188" textAnchor="middle">{text.receiver}</text>
    </>
  );
}

export function DirectDiagram({ lane, step, animate, config, text }: DiagramProps<DirectLane>) {
  const { flow } = lane;
  return (
    <svg className="diagram bridge-diagram" viewBox="0 0 500 200" aria-hidden="true" data-request-flow="baseline">
      <Endpoints text={text} pending={lane.pending} destinationHalted={destinationDown(step, config)} />
      <path className="route failure-route" d="M136 100 H364" />
      <path className="route failure-route" d="M238 88 l24 24 m0 -24 l-24 24" />
      <text className="failure-caption" x="250" y="76" textAnchor="middle">{text.xmlMismatch}</text>
      <text className="diagram-caption bridge-bad-text" x="250" y="136" textAnchor="middle">{text.unreadable}</text>
      {animate && <g key={step}>
        <FlowParticles count={flow.arrived} points={arrival} tone="good" timing={particleTiming} />
        <FlowParticles count={flow.rejected} points={[[136, 100], [190, 100], [226, 100]]} tone="bad" timing={particleTiming} />
      </g>}
    </svg>
  );
}

export function BridgeDiagram({ lane, step, animate, config, text }: DiagramProps<BridgeLane>) {
  const { flow } = lane;
  const halted = bridgeDown(step, config);
  const destinationHalted = destinationDown(step, config);
  const failing = destinationHalted && flow.failed > 0;
  return (
    <svg className="diagram bridge-diagram" viewBox="0 0 500 200" aria-hidden="true" data-request-flow="primary">
      <Endpoints text={text} pending={lane.pending} destinationHalted={destinationHalted} />
      <path className="route" d="M136 100 H178 M170 94 L178 100 L170 106" />
      <path className={`route${failing ? " failure-route" : ""}`} d="M322 100 H364 M356 94 L364 100 L356 106" />
      <path className="route" d="M250 144 V156 M244 148 L250 156 L256 148" />
      <rect className={`diagram-node bridge-box${halted ? " bridge-down" : ""}`} x="178" y="56" width="144" height="88" rx="8" />
      <text x="250" y="82" textAnchor="middle">{text.bridgeBox}</text>
      <text className="diagram-caption" x="250" y="102" textAnchor="middle">{text.converts}</text>
      {halted && <text className="diagram-caption bridge-bad-text" x="250" y="128" textAnchor="middle">{text.restarting}</text>}
      <rect className="diagram-node bridge-dlq" x="178" y="156" width="144" height="36" rx="8" />
      <text className="diagram-caption" x="190" y="179">{text.deadLetter}</text>
      {lane.deadLettered > 0 && <text className="bridge-bad-text" x="310" y="180" textAnchor="end">{lane.deadLettered}</text>}
      {animate && <g key={step}>
        <FlowParticles count={flow.arrived} points={arrival} tone="good" timing={particleTiming} />
        <FlowParticles count={flow.read} points={[[136, 100], [178, 100], [250, 100]]} tone="good" timing={particleTiming} />
        <FlowParticles count={flow.forwarded - flow.duplicates} points={toReceiver} tone="good" timing={particleTiming} />
        <FlowParticles count={flow.duplicates} points={toReceiver} tone="wait" timing={particleTiming} />
        <FlowParticles count={flow.failed} points={[[322, 100], [346, 100]]} tone="wait" timing={particleTiming} />
        <FlowParticles count={flow.deadLettered} points={[[250, 100], [250, 130], [250, 156], [250, 174]]} tone="bad" timing={particleTiming} />
      </g>}
    </svg>
  );
}
