import type { CSSProperties } from "react";
import { IsometricBlock, IsometricNode } from "../../simulation/IsometricNode";
import type { ClaimText } from "./copy";
import { claimSize, heldInBroker, orphanCount } from "./model";
import type { ClaimLane } from "./model";

type Point = readonly [number, number];
const path = (points: readonly Point[]) => `M${points.join(" L")}`;
const intake = [[105, 110], [202, 110]] as const;
const dispatch = [[298, 110], [395, 110]] as const;
const write = [[58, 140], [58, 207], [203, 207]] as const;
const retrieve = [[442, 140], [442, 207], [297, 207]] as const;
const reject = [[105, 110], [156, 110], [156, 166]] as const;

function Packet({ route, kind, event, delay = 0, duration = 650 }: {
  route: readonly Point[]; kind: "payload" | "reference" | "failure"; event: string; delay?: number; duration?: number;
}) {
  return <g className={`claim-packet claim-packet-${kind}`} data-event={event}
    style={{ offsetPath: `path('${path(route)}')`, animationDelay: `${delay}ms`, animationDuration: `${duration}ms` } satisfies CSSProperties}>
    {kind === "payload" ? <><rect x="-9" y="-7" width="18" height="14" rx="2" /><path d="M-5-3h10M-5 1h7" /></> :
      kind === "reference" ? <><circle r="7" /><path d="M-3 0h6M1-2l2 2-2 2" /></> :
        <><circle r="7" /><path d="M-3-3l6 6m0-6-6 6" /></>}
  </g>;
}

function Broker({ state }: { state?: "bad" | "wait" | "good" }) {
  return <g transform="translate(250 110)" className="iso-node claim-broker" data-state={state}>
    <g className="iso-base"><IsometricBlock u={-27} v={-27} z={0} width={54} depth={54} height={6} /></g>
    <IsometricBlock u={-23} v={-21} z={6} width={46} depth={42} height={26} />
    <IsometricBlock u={-20} v={-18} z={32} width={40} depth={36} height={8} />
    <g transform="matrix(1 .5 0 1 -42 -32)">
      <rect x="5" y="4" width="35" height="15" rx="2" className="iso-panel" />
      <path d="M10 9h5m4 0h15M10 14h5m4 0h15" className="iso-mark" />
    </g>
  </g>;
}

function Storage({ orphans, count }: { orphans: number; count: number }) {
  return <g transform="translate(250 207)" className="iso-node claim-storage" data-orphans={orphans} data-blobs={count}>
    <g className="iso-base"><IsometricBlock u={-26} v={-22} z={0} width={52} depth={44} height={6} /></g>
    <IsometricBlock u={-22} v={-18} z={6} width={44} depth={36} height={30} />
    <IsometricBlock u={-24} v={-20} z={36} width={48} depth={40} height={5} />
    <g transform="matrix(1 .5 0 1 -39 -29)">
      <rect x="4" y="3" width="32" height="19" rx="2" className="iso-panel" />
      <path d="M9 8h21M9 13h21M9 18h21" className="iso-mark" />
    </g>
    {orphans > 0 && <circle className="claim-warning" cx="30" cy="-35" r="7" />}
  </g>;
}

type DiagramProps = {
  lane: ClaimLane; claim: boolean; step: number; size: number; limit: number; text: ClaimText;
};

export function ClaimDiagram({ lane, claim, step, size, limit, text }: DiagramProps) {
  const crashed = step > 0 && lane.outcome === "crashed";
  const delivered = step > 0 && lane.outcome === "delivered";
  const rejected = step > 0 && lane.outcome === "rejected";
  const redeemed = lane.redeemed;
  const sameStep = redeemed?.sentAt === step;
  const orphans = orphanCount(lane);
  const message = claim ? claimSize : size;
  const retrieveDelay = sameStep ? 1300 : 650;
  return <div className="claim-scene" aria-hidden="true">
    <svg className="diagram claim-stage" viewBox="0 0 500 245" data-request-flow={claim ? "primary" : "baseline"}>
      <path className="route claim-rail" data-rail="intake" d={path(intake)} />
      <path className="route claim-rail" data-rail="dispatch" d={path(dispatch)} />
      <path className="route claim-arrow" d="M179 105l8 5-8 5 M373 105l8 5-8 5" />
      {claim ? <>
        <path className="route claim-rail claim-payload-rail" data-rail="write" d={path(write)} />
        <path className="route claim-rail claim-payload-rail" data-rail="retrieve" d={path(retrieve)} />
        <path className="route claim-arrow" d="M181 202l8 5-8 5 M320 202l-8 5 8 5" />
      </> : <>
        <path className="route failure-route" data-rail="reject" d={path(reject)} />
        {rejected && <><path className="claim-stop" d="M150 161l12 12m0-12-12 12" /><text className="diagram-caption failure-caption" x="169" y="174">{text.rejected}</text></>}
      </>}
      <IsometricNode x={58} y={110} scale={1.18} kind="caller" state={crashed ? "bad" : undefined} />
      <Broker state={rejected ? "bad" : lane.pending.length ? "wait" : undefined} />
      <IsometricNode x={442} y={110} scale={1.18} kind="server" state={redeemed?.result === "expired" ? "bad" : redeemed ? "good" : undefined} />
      {claim && <Storage orphans={orphans} count={lane.blobs.length} />}
      {step > 0 && <g key={step}>
        {claim && <Packet route={write} kind="payload" event="write" />}
        {delivered && <Packet route={sameStep ? [...intake, ...dispatch] : intake} kind={claim ? "reference" : "payload"} event="send" delay={claim ? 650 : 0} />}
        {rejected && <Packet route={reject} kind="failure" event="reject" />}
        {redeemed && !sameStep && <Packet route={dispatch} kind={claim ? "reference" : "payload"} event="dispatch" />}
        {claim && redeemed && <Packet route={retrieve} kind="reference" event="retrieve" delay={retrieveDelay} duration={350} />}
        {claim && redeemed?.result === "processed" && <Packet route={[...retrieve].reverse()} kind="payload" event="retrieved" delay={retrieveDelay + 350} duration={350} />}
        {claim && redeemed?.result === "expired" && <Packet route={[...retrieve].reverse()} kind="failure" event="expired" delay={retrieveDelay + 350} duration={350} />}
      </g>}
    </svg>
    <div className="claim-scene-labels">
      <div><strong>{text.producer}</strong><span className={crashed ? "bad" : undefined}>{step === 0 ? "—" : crashed ? text.crashed : text.payloadCaption(size)}</span></div>
      <div><strong>{text.broker}</strong><span className={rejected ? "bad" : undefined}>{step === 0 || crashed ? `— / ${limit}` : text.messageSize(message, limit)}</span><span>{text.held(heldInBroker(lane))}</span></div>
      <div><strong>{text.consumer}</strong>{redeemed?.result === "expired" && <span className="bad">{text.expired}</span>}</div>
      {claim && <div className="claim-storage-label"><strong>{text.blobStorage}</strong><span className={orphans ? "bad" : undefined}>{text.blobCaption(lane.blobs.length, orphans)}</span></div>}
    </div>
  </div>;
}
