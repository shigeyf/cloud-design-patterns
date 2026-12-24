import type { CSSProperties } from "react";
import { IsometricNode } from "../../simulation/IsometricNode";
import { gapService } from "./model";
import type { OffloadConfig, OffloadState, RequestKind, TrafficRequest } from "./model";
import type { OffloadCopy } from "./copy";

type Point = readonly [number, number];
type Packet = { kind: RequestKind; response?: boolean; rejected?: boolean; delay: number };

function Track({ from, to, packets, route }: { from: Point; to: Point; packets: Packet[]; route: string }) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const length = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx) * 180 / Math.PI;
  return (
    <g transform={`translate(${from.join(" ")}) rotate(${angle})`} data-route={route}>
      <path className="offload-request-rail" d={`M0 -4 H${length}`} />
      <path className="offload-response-rail" d={`M0 4 H${length}`} />
      <path className="offload-arrow" d={`M${length / 2 - 3} -7l4 3-4 3 M${length / 2 + 3} 1l-4 3 4 3`} />
      {packets.map((packet, index) => (
        <g key={index} className="offload-packet" data-kind={packet.kind}
          data-response={packet.response || undefined} data-rejected={packet.rejected || undefined}
          style={{ "--offload-distance": `${length}px`, animationDelay: `${packet.delay}ms` } as CSSProperties}>
          <circle cy={packet.response ? 4 : -4} r="5.5" />
          {packet.response && <path d={packet.rejected ? "M-2 2l4 4m0-4-4 4" : "M-3 4l2 2 4-4"} />}
        </g>
      ))}
    </g>
  );
}

function responseRejected(request: TrafficRequest, config: OffloadConfig, offloaded: boolean) {
  if (request.kind === "valid") return false;
  return offloaded || config.scenario !== "auth-gap" || request.service !== gapService;
}

export function OffloadScene({ offloaded, state, config, text }: {
  offloaded: boolean; state: OffloadState; config: OffloadConfig; text: OffloadCopy;
}) {
  const certificate = config.scenario === "certificate";
  const requests = state.requests;
  const packet = (request: typeof requests[number], delay: number, response = false): Packet => ({
    kind: request.kind, delay, response,
    rejected: response && responseRejected(request, config, offloaded),
  });
  const rows = Array.from({ length: config.services }, (_, index) => 205 + (index - (config.services - 1) / 2) * 73);
  const caller: Point = [91, 205];
  const gatewayIn: Point = [124, 205];
  const gatewayOut: Point = [202, 205];
  const routeEnd = (index: number): Point => [257, rows[index]];
  const forward = requests.filter(request => !offloaded || request.kind === "valid");
  return (
    <div className="offload-scene" data-request-flow={offloaded ? "primary" : "baseline"}>
      <div className="offload-scene-key">
        <span>{text.scenarios[config.scenario].source}</span>
        <span>{offloaded ? text.gateway : text.noGateway}</span>
        <span>{text.serviceList}</span>
      </div>
      <svg className="offload-stage" viewBox="0 0 375 410" aria-hidden="true">
        <ellipse className="offload-shadow" cx="52" cy="215" rx="48" ry="20" />
        {offloaded && <ellipse className="offload-shadow" cx="163" cy="215" rx="48" ry="20" />}
        {rows.map((y, index) => <ellipse key={index} className="offload-shadow" cx="290" cy={y + 8} rx="36" ry="15" />)}
        {offloaded && <Track from={caller} to={gatewayIn} route="client-gateway" packets={[
          ...requests.map((request, i) => packet(request, i * 12)),
          ...requests.map((request, i) => packet(request, (request.kind === "valid" ? 690 : 230) + i * 12, true)),
        ]} />}
        {rows.map((_, index) => {
          const selected = (offloaded ? forward : requests).filter(request => request.service === index);
          return <Track key={index} from={offloaded ? gatewayOut : caller} to={routeEnd(index)} route={`service-${index}`}
            packets={[
              ...selected.map((request, i) => packet(request, (offloaded ? 230 : 0) + i * 12)),
              ...selected.map((request, i) => packet(request, (offloaded ? 460 : 230) + i * 12, true)),
            ]} />;
        })}
        <IsometricNode x={52} y={205} kind="caller" scale={1.05} />
        {offloaded && <IsometricNode x={163} y={205} kind="gateway" scale={1.1}
          state={certificate ? state.offloaded.edgeCertificateUpdated ? "good" : "wait" : state.offloaded.edgeRejected ? "bad" : undefined} />}
        {rows.map((y, index) => {
          const lane = offloaded ? state.offloaded : state.without;
          const service = lane.services[index];
          const active = requests.some(request => request.service === index && (!offloaded || request.kind === "valid"));
          const leaked = !offloaded && config.scenario === "auth-gap" && active && index === gapService;
          return <g key={index}>
            <IsometricNode x={290} y={y} kind="server" scale={.8}
              state={certificate && !offloaded ? service.certificateUpdated ? "good" : "wait" : leaked ? "bad" : active ? "good" : undefined} />
            <text className="offload-service-name" x="326" y={y + 4}>{text.serviceNames[index]}</text>
          </g>;
        })}
      </svg>
    </div>
  );
}
