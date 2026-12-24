import type { CSSProperties } from "react";
import { IsometricBlock, IsometricNode } from "../../simulation/IsometricNode";
import { bridgeDown, destinationDown } from "./model";
import type { BridgeConfig, BridgeLane, DirectLane } from "./model";
import type { BridgeText } from "./copy";

type DiagramProps<Lane> = { lane: Lane; step: number; animate: boolean; config: BridgeConfig; text: BridgeText };

// Each segment begins and ends at a device port; delays preserve the read/convert/forward sequence.
const paths = {
  arrival: "M 5 105 L 36 105",
  read: "M 154 105 L 245 105",
  direct: "M 154 105 L 283 105",
  forward: "M 355 105 L 446 105 L 595 105",
  failed: "M 355 105 L 446 105",
  deadLetter: "M 355 105 L 390 140 L 333 202",
} as const;

function Packets({ count, path, tone, delay = 0 }: { count: number; path: string; tone: "good" | "wait" | "bad"; delay?: number }) {
  return Array.from({ length: Math.min(count, 4) }, (_, index) => (
    <g key={index} className={`bridge-packet bridge-packet-${tone}`} data-path={path}
      style={{ offsetPath: `path('${path}')`, animationDelay: `${delay + index * 160}ms` } as CSSProperties}>
      <circle r="8" /><path d="M-4-2h8v5h-8z M-4-2l4 3 4-3" />
    </g>
  ));
}

function Broker({ pending }: { pending: number }) {
  return <g className="bridge-broker" data-pending={pending} transform="translate(95 105)">
    <IsometricNode x={0} y={0} kind="queue" scale={1.35} state={pending > 0 ? "wait" : undefined} />
    {Array.from({ length: Math.min(pending, 4) }, (_, index) => (
      <g key={index} transform={`translate(${(index - 1.5) * 13} -29)`} className="bridge-queued">
        <rect x="-5" y="-4" width="10" height="8" rx="1" /><path d="M-5-3l5 4 5-4" />
      </g>
    ))}
  </g>;
}

function Converter({ halted }: { halted: boolean }) {
  return <g className="iso-node bridge-converter" data-state={halted ? "bad" : "good"} transform="translate(300 105) scale(1.25)">
    <g className="iso-base"><IsometricBlock u={-22} v={-22} z={0} width={44} depth={44} height={6} /></g>
    <IsometricBlock u={-19} v={-18} z={6} width={38} depth={36} height={10} />
    <IsometricBlock u={-16} v={-15} z={16} width={32} depth={30} height={27} />
    <g transform="matrix(1 .5 -1 .5 -1 -61)">
      <rect x="4" y="4" width="25" height="23" rx="2" className="iso-panel" />
      <path d="M8 11h16l-4-4m4 4-4 4M24 20H8l4-4m-4 4 4 4" className="iso-mark" />
    </g>
    <g transform="matrix(1 .5 0 1 -32 -44)">
      <rect x="4" y="5" width="27" height="9" rx="1" className="iso-panel" />
      <path d="M8 9h3m4 0h3m4 0h4" className="iso-mark" />
    </g>
  </g>;
}

function DeadLetter({ count }: { count: number }) {
  return <g className="iso-node bridge-dead-letter" data-state={count > 0 ? "bad" : undefined} transform="translate(300 202) scale(.75)">
    <g className="iso-base"><IsometricBlock u={-22} v={-22} z={0} width={44} depth={44} height={6} /></g>
    <IsometricBlock u={-17} v={-15} z={6} width={34} depth={30} height={20} />
    <g transform="matrix(1 .5 -1 .5 -1 -43)">
      <rect x="5" y="5" width="24" height="20" rx="2" className="iso-panel" />
      <path d="M10 10l14 10m0-10L10 20" className="iso-mark" />
    </g>
  </g>;
}

function Labels({ text, pending, destinationHalted, halted, direct, deadLettered }: {
  text: BridgeText; pending: number; destinationHalted: boolean; halted?: boolean; direct?: boolean; deadLettered?: number;
}) {
  return <div className="bridge-scene-labels">
    <div><strong>{text.broker}</strong><span>{text.sender} · {text.xml}</span>{pending > 0 && <span className="bridge-wait-text">{text.waiting(pending)}</span>}</div>
    <div><strong>{direct ? text.xmlMismatch : text.bridgeBox}</strong><span>{direct ? text.unreadable : text.converts}</span>{halted && <span className="bridge-bad-text">{text.restarting}</span>}</div>
    <div><strong>{text.destination}</strong><span>{text.receiver} · {text.json}</span>{destinationHalted && <span className="bridge-bad-text">{text.down}</span>}</div>
    {!direct && <div className="bridge-dlq-label"><strong>{text.deadLetter}</strong> · {deadLettered}</div>}
  </div>;
}

function Endpoints({ pending, destinationHalted }: { pending: number; destinationHalted: boolean }) {
  return <>
    <Broker pending={pending} />
    <IsometricNode x={505} y={105} kind="server" scale={1.35} state={destinationHalted ? "bad" : undefined} />
  </>;
}

export function DirectDiagram({ lane, step, animate, config, text }: DiagramProps<DirectLane>) {
  const down = destinationDown(step, config);
  return <div className="bridge-scene">
    <svg className="diagram bridge-diagram" viewBox="0 0 600 150" aria-hidden="true" data-request-flow="baseline">
      <path className="bridge-rail" d={paths.arrival} />
      <path className="bridge-rail bridge-rail-bad" d="M154 105 H446" />
      <path className="bridge-rail" d="M564 105 H595" />
      <Endpoints pending={lane.pending} destinationHalted={down} />
      <g className="bridge-stop"><circle cx="300" cy="105" r="17" /><path d="M293 98l14 14m0-14-14 14" /></g>
      {animate && <g key={step}>
        <Packets count={lane.flow.arrived} path={paths.arrival} tone="good" />
        <Packets count={lane.flow.rejected} path={paths.direct} tone="bad" delay={400} />
      </g>}
    </svg>
    <Labels text={text} pending={lane.pending} destinationHalted={down} direct />
  </div>;
}

export function BridgeDiagram({ lane, step, animate, config, text }: DiagramProps<BridgeLane>) {
  const halted = bridgeDown(step, config);
  const down = destinationDown(step, config);
  const { flow } = lane;
  return <div className="bridge-scene">
    <svg className="diagram bridge-diagram" viewBox="0 0 600 235" aria-hidden="true" data-request-flow="primary">
      <path className="bridge-rail" d={paths.arrival} />
      <path className="bridge-rail" d={paths.read} />
      <path className={`bridge-rail${down ? " bridge-rail-bad" : ""}`} d="M355 105 H446" />
      <path className="bridge-rail" d="M564 105 H595" />
      <path className={`bridge-rail bridge-rail-dlq${lane.deadLettered > 0 ? " bridge-rail-bad" : ""}`} d={paths.deadLetter} />
      <Endpoints pending={lane.pending} destinationHalted={down} />
      <Converter halted={halted} />
      <DeadLetter count={lane.deadLettered} />
      <text className="bridge-format" x="197" y="92" textAnchor="middle">XML</text>
      <text className="bridge-format" x="401" y="92" textAnchor="middle">JSON</text>
      {animate && <g key={step}>
        <Packets count={flow.arrived} path={paths.arrival} tone="good" />
        <Packets count={flow.read} path={paths.read} tone="good" />
        <Packets count={flow.forwarded - flow.duplicates} path={paths.forward} tone="good" delay={600} />
        <Packets count={flow.duplicates} path={paths.forward} tone="wait" delay={600} />
        <Packets count={flow.failed} path={paths.failed} tone="wait" delay={600} />
        <Packets count={flow.deadLettered} path={paths.deadLetter} tone="bad" delay={600} />
      </g>}
    </svg>
    <Labels text={text} pending={lane.pending} destinationHalted={down} halted={halted} deadLettered={lane.deadLettered} />
  </div>;
}
