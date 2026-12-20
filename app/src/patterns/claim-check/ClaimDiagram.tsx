import { FlowParticles } from "../../simulation/FlowParticles";
import type { ClaimText } from "./copy";
import { claimSize, heldInBroker, orphanCount } from "./model";
import type { ClaimLane } from "./model";

export const particleTiming = { duration: 1600, stagger: 0 };

const producerOut: readonly [number, number] = [110, 60];
const brokerCenter: readonly [number, number] = [255, 60];
const consumerIn: readonly [number, number] = [390, 60];
const blobIn: readonly [number, number] = [160, 158];
const blobOut: readonly [number, number] = [340, 158];
const meterWidth = 120;

type DiagramProps = {
  lane: ClaimLane;
  claim: boolean;
  step: number;
  size: number;
  limit: number;
  text: ClaimText;
};

export function ClaimDiagram({ lane, claim, step, size, limit, text }: DiagramProps) {
  const crashed = lane.outcome === "crashed";
  const message = crashed ? null : claim ? claimSize : size;
  const over = message !== null && message > limit;
  const fill = message === null || step === 0 ? 0 : Math.min(message / limit, 1);
  const orphans = orphanCount(lane);
  const redeemed = lane.redeemed;
  const sameStep = redeemed?.sentAt === step;
  const delivered = lane.outcome === "delivered";
  const consumed = redeemed && !sameStep;
  return (
    <svg className="diagram" viewBox="0 0 500 190" aria-hidden="true" data-request-flow={claim ? "primary" : "baseline"}>
      <path className="route" d="M110 60 H180 M171 54 L180 60 L171 66 M330 60 H390 M381 54 L390 60 L381 66" />
      {claim ? <>
        <path className="route" d="M60 90 V158 H160 M151 152 L160 158 L151 164 M440 90 V158 H340" />
        <rect className={`diagram-queue claim-blob${orphans > 0 ? " claim-orphans" : ""}`} x="160" y="132" width="180" height="52" rx="8" />
        <text x="250" y="154" textAnchor="middle">{text.blobStorage}</text>
        <text className="diagram-caption" x="250" y="174" textAnchor="middle">{text.blobCaption(lane.blobs.length, orphans)}</text>
        {redeemed?.result === "expired" && <text className="diagram-caption failure-caption" x="432" y="130" textAnchor="end">{text.expired}</text>}
      </> : <>
        <path className="route failure-route" d="M150 60 V150 M145 145 l10 10 m0 -10 l-10 10" />
        <text className="diagram-caption failure-caption" x="168" y="156">{text.rejected}</text>
      </>}
      <rect className={`diagram-node${crashed ? " claim-crashed" : ""}`} x="10" y="30" width="100" height="60" rx="8" />
      <text x="60" y="55" textAnchor="middle">{text.producer}</text>
      <text className={`diagram-caption${crashed ? " failure-caption" : ""}`} x="60" y="77" textAnchor="middle">
        {step === 0 ? "—" : crashed ? text.crashed : text.payloadCaption(size)}
      </text>
      <rect className="diagram-queue" x="180" y="20" width="150" height="90" rx="8" />
      <text x="255" y="42" textAnchor="middle">{text.broker}</text>
      <rect className="slot" x="195" y="52" width={meterWidth} height="12" rx="3" />
      {fill > 0 && <rect className={`slot filled${over ? " claim-over" : ""}`} x="195" y="52" width={meterWidth * fill} height="12" rx="3" />}
      <text className={`diagram-caption${over ? " failure-caption" : ""}`} x="255" y="84" textAnchor="middle">
        {message === null || step === 0 ? `— / ${limit}` : text.messageSize(message, limit)}
      </text>
      <text className="diagram-caption" x="255" y="102" textAnchor="middle">{text.held(heldInBroker(lane))}</text>
      <rect className="diagram-node" x="390" y="30" width="100" height="60" rx="8" />
      <text x="440" y="66" textAnchor="middle">{text.consumer}</text>
      {step > 0 && <g key={step}>
        {claim && <FlowParticles points={[[60, 90], [60, 158], blobIn]} tone="wait" timing={particleTiming} />}
        {delivered && <FlowParticles
          points={sameStep ? [producerOut, brokerCenter, consumerIn] : [producerOut, [180, 60], brokerCenter]}
          tone="good" timing={particleTiming} />}
        {consumed && <FlowParticles points={[brokerCenter, [330, 60], consumerIn]} tone="good" timing={particleTiming} />}
        {!claim && lane.outcome === "rejected" && <FlowParticles points={[producerOut, [150, 60], [150, 150]]} tone="bad" timing={particleTiming} />}
        {claim && redeemed?.result === "processed" && <FlowParticles points={[blobOut, [440, 158], [440, 90]]} tone="wait" timing={particleTiming} />}
        {claim && redeemed?.result === "expired" && <FlowParticles points={[[440, 90], [440, 158], blobOut]} tone="bad" timing={particleTiming} />}
      </g>}
    </svg>
  );
}
