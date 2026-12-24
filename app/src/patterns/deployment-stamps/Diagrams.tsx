import type { CSSProperties } from "react";
import { IsometricNode } from "../../simulation/IsometricNode";
import { conditionOf } from "./copy";
import type { StampsCopy } from "./copy";
import { isDeployed } from "./model";
import type { Lane, StampsConfig, Unit } from "./model";

type Tone = "good" | "wait" | "bad";

function toneOf(unit: Unit, capacity: number): Tone {
  return unit.status === "failing" ? "bad" : unit.status === "held" || unit.tenants > capacity ? "wait" : "good";
}

function responseTone(unit: Unit, capacity: number): Tone {
  return unit.status === "failing" ? "bad" : unit.tenants > capacity ? "wait" : "good";
}

function Rail({ request, response, tone, active = true, delay = 0 }: {
  request: string; response: string; tone: Tone; active?: boolean; delay?: number;
}) {
  return (
    <g className={active ? "ds-rail" : "ds-rail ds-rail-off"} data-active={active} data-outcome={tone}>
      <path className="ds-request-rail" d={request} />
      <path className="ds-response-rail" d={response} />
      {active && <>
        <g className="ds-packet ds-request-packet" data-packet="request"
          style={{ offsetPath: `path('${request}')`, animationDelay: `${delay}s` } as CSSProperties}>
          <circle r="8" /><circle className="ds-glint" cx="-2.5" cy="-2.5" r="2" />
        </g>
        <g className={`ds-packet ds-response-packet ds-response-${tone}`} data-packet="response" data-outcome={tone}
          style={{ offsetPath: `path('${response}')`, animationDelay: `${delay + 1.15}s` } as CSSProperties}>
          <circle r="7" /><path d={tone === "bad" ? "M-3-3l6 6m0-6-6 6" : "M-3 0l2 2 4-4"} />
        </g>
      </>}
    </g>
  );
}

function Caption({ x, y, name, detail }: { x: number; y: number; name: string; detail?: string }) {
  return <text x={x} y={y} textAnchor="middle" className="ds-label">
    <tspan x={x}>{name}</tspan>{detail && <tspan x={x} dy="17" className="ds-detail">{detail}</tspan>}
  </text>;
}

function Legend({ text }: { text: StampsCopy }) {
  return <p className="ds-legend"><span className="ds-key-request">● {text.request}</span><span className="ds-key-response">● {text.response}</span><span className="ds-key-wait">● {text.slowResponse}</span><span className="ds-key-failure">● {text.failedResponse}</span></p>;
}

export function SingleDiagram({ lane, config, text }: { lane: Lane; step: number; config: StampsConfig; text: StampsCopy }) {
  const unit = lane.units[0];
  const tone = toneOf(unit, config.capacity);
  return <>
    <svg className="diagram ds-diagram" viewBox="0 0 480 245" aria-hidden="true" data-request-flow="baseline">
      <g>
        <Rail request="M124 144 H312" response="M312 160 H124" tone={responseTone(unit, config.capacity)} />
      </g>
      <IsometricNode x={80} y={152} kind="caller" />
      <IsometricNode x={383} y={152} kind="server" scale={1.6} state={tone} />
      <Caption x={80} y={192} name={text.tenants} />
      <Caption x={383} y={202} name={text.unitName("single", 0)} detail={`${unit.tenants} / ${config.capacity} · ${conditionOf(text, unit.status, config.scenario)}`} />
    </svg>
    <Legend text={text} />
  </>;
}

const stampY = [88, 208, 328, 448] as const;

export function StampsDiagram({ lane, config, text }: { lane: Lane; step: number; config: StampsConfig; text: StampsCopy }) {
  return <>
    <svg className="diagram ds-diagram" viewBox="0 0 480 515" aria-hidden="true" data-request-flow="primary">
      <g>
        {lane.units.map((unit, index) => {
          const deployed = isDeployed(unit);
          const y = stampY[index];
          const tone = responseTone(unit, config.capacity);
          return <g key={index} data-stamp={index + 1} data-status={deployed ? unit.status : "off"}>
            <Rail request={`M219 262 H280 V${y - 7} H344`} response={`M344 ${y + 7} H292 V278 H219`}
              tone={tone} active={deployed} delay={index * .35} />
            {deployed && <Rail request="M99 262 H131" response="M131 278 H99" tone={tone} delay={index * .35} />}
          </g>;
        })}
      </g>
      <IsometricNode x={55} y={270} kind="caller" />
      <IsometricNode x={175} y={270} kind="gateway" />
      <Caption x={55} y={308} name={text.tenants} />
      <Caption x={175} y={308} name={text.router[0]} detail={text.router[1]} />
      {lane.units.map((unit, index) => {
        const deployed = isDeployed(unit);
        return <g key={index} className={deployed ? undefined : "ds-device-off"}>
          <IsometricNode x={389} y={stampY[index]} kind="server" state={deployed ? toneOf(unit, config.capacity) : undefined} />
          <Caption x={389} y={stampY[index] + 36} name={text.unitName("stamps", index)}
            detail={deployed ? `${unit.tenants}/${config.capacity} · ${conditionOf(text, unit.status, config.scenario)}` : text.notDeployed} />
        </g>;
      })}
    </svg>
    <Legend text={text} />
  </>;
}
