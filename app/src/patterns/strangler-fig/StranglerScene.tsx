import { IsometricNode } from "../../simulation/IsometricNode";
import type { StranglerCopy } from "./copy";
import type { LaneOutcome } from "./model";

const paths = {
  legacy: {
    request: "M110 160 H205 C295 160 280 77 365 77",
    response: "M365 91 C280 91 295 174 205 174 H110",
  },
  new: {
    request: "M110 160 H205 C295 160 280 237 365 237",
    response: "M365 251 C280 251 295 174 205 174 H110",
  },
} as const;

export function StranglerScene({ facade, outcome, text }: {
  facade: boolean; outcome: LaneOutcome; text: StranglerCopy;
}) {
  const legacyShare = 100 - outcome.newShare;
  const switchNode = facade ? text.facadeNode : text.switchNode;
  return (
    <div className="strangler-fig-flow" data-request-flow={facade ? "primary" : "baseline"}>
      <svg className="strangler-fig-scene" viewBox="0 0 480 300" aria-hidden="true">
        <ellipse className="strangler-fig-shadow" cx="60" cy="181" rx="49" ry="15" />
        <ellipse className="strangler-fig-shadow" cx="205" cy="181" rx="49" ry="15" />
        <ellipse className="strangler-fig-shadow" cx="415" cy="98" rx="49" ry="15" />
        <ellipse className="strangler-fig-shadow" cx="415" cy="258" rx="49" ry="15" />
        {(["legacy", "new"] as const).map(route => {
          const active = route === "legacy" ? legacyShare > 0 : outcome.newShare > 0;
          return <g key={route} data-route={route} data-active={active}>
            <path className="strangler-fig-rail strangler-fig-request-rail" d={paths[route].request} />
            <path className="strangler-fig-rail strangler-fig-response-rail" d={paths[route].response} />
          </g>;
        })}
        <path className="strangler-fig-arrow" d="M130 154l7 6-7 6 M137 168l-7 6 7 6" />
        <IsometricNode x={60} y={168} kind="caller" scale={1.15} />
        <IsometricNode x={205} y={168} kind="gateway" scale={1.15} />
        <IsometricNode x={415} y={85} kind="server" scale={1.15} state="wait" />
        <IsometricNode x={415} y={245} kind="server" scale={1.15} state={outcome.impacted ? "bad" : "good"} />
        {outcome.slices.map((slice, index) => (
          <g key={slice.id} data-slice={slice.id} data-route={slice.route} data-state={slice.state}>
            <g className="strangler-fig-packet strangler-fig-request"
              style={{ offsetPath: `path("${paths[slice.route].request}")`, animationDelay: `${index * .05}s` }}>
              <circle r="8" />
              <circle className="strangler-fig-glint" cx="-2.5" cy="-2.5" r="2" />
            </g>
            <g className="strangler-fig-packet strangler-fig-response" data-result={slice.state === "defective" ? "failure" : "success"}
              style={{ offsetPath: `path("${paths[slice.route].response}")`, animationDelay: `${index * .05 + .42}s` }}>
              <circle r="7" />
              <path d={slice.state === "defective" ? "M-3 -3l6 6m0-6-6 6" : "M-3 0l2 3 5-6"} />
            </g>
          </g>
        ))}
      </svg>
      <div className="strangler-fig-legend">
        <span><strong>{text.users[0]}</strong><small>{text.users[1]}</small></span>
        <span><strong>{switchNode[0]}</strong><small>{switchNode[1]}</small></span>
        <span><strong>↑ {text.legacy} · {legacyShare}%</strong></span>
        <span><strong>↓ {text.newSystem} · {outcome.newShare}%</strong></span>
      </div>
      <p className="muted strangler-fig-traffic-legend">{text.trafficLegend}</p>
    </div>
  );
}
