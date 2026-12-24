import type { CSSProperties } from "react";
import { IsometricNode } from "../../simulation/IsometricNode";

const ingress = "M88 96 138 71 187 96";
const pacedSend = "M253 96 303 71 352 96";
const directSend = "M88 96 154 63 220 96 286 63 352 96";
const pacedReturn = "M352 108 303 83 253 108";
const directReturn = "M352 108 286 75 220 108 154 75 88 108";
const store = "M214 116 188 129 214 142";
const pickUp = "M214 142 188 129 214 116";
const returnToQueue = `${pacedReturn} 232 118 214 116 188 129 214 142`;

function Packets({ path, count, stage, returning = false, spur = false, onArrival }: {
  path: string; count: number; stage: number; returning?: boolean; spur?: boolean; onArrival?: () => void;
}) {
  return Array.from({ length: count }, (_, index) => (
    <g key={index} className={`rate-packet${returning ? " rate-packet-429" : ""}${spur ? " rate-packet-spur" : ""}`}
      style={{ "--rate-path": `path("${path}")`, "--rate-stage": stage, "--rate-index": index } as CSSProperties}
      onAnimationEnd={index === count - 1 ? onArrival : undefined}>
      <circle r={5.5} />
      {returning ? <path d="m-2-2 4 4m0-4-4 4" /> : <circle className="rate-packet-glint" cx="-1.5" cy="-1.5" r="1.5" />}
    </g>
  ));
}

export function RateScene({
  paced, texts, queue, waiting, incoming, sent, accepted, rejected, arrived, reducedMotion,
  onReceive, onStore, onSend, onReturn,
}: {
  paced: boolean;
  texts: { caller: string; gate: string; queue: string; backend: string };
  queue: number; waiting: boolean; incoming: number; sent: number; accepted: number; rejected: number; arrived: boolean;
  reducedMotion: boolean; onReceive: () => void; onStore: () => void; onSend: () => void; onReturn: () => void;
}) {
  const outbound = paced ? pacedSend : directSend;
  const inbound = paced ? pacedReturn : directReturn;
  const sendStage = paced ? 1 : 0;
  return (
    <div className="rate-scene">
      <svg className="rate-stage" viewBox="0 0 440 206" aria-hidden="true" focusable="false">
        <path className="rate-ground-edge" d="M4 114 174 199H266L436 114V120L266 205H174L4 120Z" />
        <path className="rate-ground" d="M4 114 174 29H266L436 114 266 199H174Z" />
        <g className="rate-rails">
          {paced && <path className="rate-queue-spur" d={store} />}
          <path className="rate-rail-bed" d={outbound} />
          <path className="rate-send-rail" d={outbound} />
          {paced && <><path className="rate-rail-bed" d={ingress} /><path className="rate-send-rail" d={ingress} /></>}
          <path className="rate-return-rail" d={inbound} data-active={arrived && rejected > 0} />
          <path className="rate-rail-arrow" d={paced
            ? "M164 81l4 5-7 1m168-6 4 5-7 1m-56 12-6 4 7 2"
            : "M192 77l4 5-7 1m146 14-6-4 1 7"} />
        </g>
        <IsometricNode x={55} y={100} kind="caller" />
        <IsometricNode x={385} y={100} kind="server" state={arrived && sent > 0 ? (accepted > 0 ? "good" : "bad") : undefined} />
        {paced && <>
          <IsometricNode x={220} y={100} kind="gateway" state={waiting ? "wait" : undefined} />
          <IsometricNode x={220} y={165} kind="queue" state={queue > 0 ? "wait" : undefined} />
        </>}
        {!reducedMotion && <>
          {paced && (incoming > 0 ? <>
            <Packets path={ingress} count={incoming} stage={0} onArrival={onReceive} />
            <Packets path={store} count={incoming - sent} stage={1} spur onArrival={onStore} />
          </> : <Packets path={pickUp} count={sent} stage={0} spur onArrival={onReceive} />)}
          <Packets path={outbound} count={sent} stage={sendStage} onArrival={onSend} />
          <Packets path={paced ? returnToQueue : inbound} count={rejected} stage={sendStage + 1} returning onArrival={onReturn} />
        </>}
      </svg>
      <span className="rate-scene-label rate-scene-caller">{texts.caller}</span>
      <span className="rate-scene-label rate-scene-api">{texts.backend}</span>
      {paced && <>
        <span className="rate-scene-label rate-scene-gate">{texts.gate}</span>
        <span className="rate-scene-label rate-scene-queue">{texts.queue}: {queue}</span>
      </>}
    </div>
  );
}
