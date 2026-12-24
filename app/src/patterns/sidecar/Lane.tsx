import { Card } from "@/components/ui/card";
import type { ReactNode } from "react";
import type { SidecarCopy } from "./copy";
import { metricKeys, snapshot } from "./model";
import type { AppView, Lane, LaneView, SidecarScenario } from "./model";
import { SidecarScene } from "./SidecarScene";

type PartState = AppView["helper"] | "down";

function Part({ state, name, status, children }: { state: PartState; name: string; status: string; children?: ReactNode }) {
  return (
    <div className="sidecar-part" data-state={state}>
      <span className="sidecar-part-name">{name}</span>
      <strong>{status}</strong>
      {children}
    </div>
  );
}

function AppCard({ lane, scenario, step, view, tick, text }: {
  lane: Lane; scenario: SidecarScenario; step: number; view: AppView; tick?: LaneView["ticks"][number]; text: SidecarCopy;
}) {
  const { app, codeChanged, helper, version, running } = view;
  const appState: PartState = running ? "ok" : "down";
  const appStatus = running ? text.running : text.down;
  const helperVersion = version ? <small>{text.version(version)}</small> : null;
  const helperKey = `${helper}-${version}-${running}`;
  return (
    <li className="sidecar-app">
      <div className="sidecar-app-head">
        <strong>{text.apps[app]}</strong>
        {scenario !== "failure" && <span className={`sidecar-chip ${codeChanged ? "bad" : "good"}`}>{codeChanged ? text.codeChanged : text.codeUnchanged}</span>}
      </div>
      <SidecarScene lane={lane} scenario={scenario} step={step} view={view} tick={tick} text={text} />
      {lane === "library"
        ? (
          <div className="sidecar-box sidecar-process" data-state={appState}>
            <span className="sidecar-box-title">{text.process}</span>
            <Part key={`code-${running}`} state={appState} name={text.appCode} status={appStatus} />
            <Part key={helperKey} state={helper} name={text.helperLibrary} status={text.helperStates[helper]}>{helperVersion}</Part>
          </div>
        )
        : (
          <div className="sidecar-box sidecar-replica">
            <span className="sidecar-box-title">{text.replica}</span>
            <Part state="ok" name={text.appContainer} status={text.running} />
            <Part key={helperKey} state={helper} name={text.helperContainer} status={text.helperStates[helper]}>{helperVersion}</Part>
          </div>
        )}
    </li>
  );
}

function Timeline({ view, text }: { view: LaneView; text: SidecarCopy }) {
  const slots = Array.from({ length: 5 }, (_, index) => view.ticks[index]);
  return (
    <div className="sidecar-timeline" role="group" aria-label={text.timeline}>
      <span className="sidecar-timeline-label" />
      {slots.map((_, index) => <span key={index} className="sidecar-timeline-tick">{text.tick(index + 1)}</span>)}
      <span className="sidecar-timeline-label">{text.requests}</span>
      {slots.map((tick, index) => (
        <span key={index} className={tick ? tick.served ? "good" : "bad" : "muted"}>
          {tick ? tick.served ? text.served : text.failedRequest : "–"}
        </span>
      ))}
      <span className="sidecar-timeline-label">{text.telemetry}</span>
      {slots.map((tick, index) => (
        <span key={index} className={tick ? tick.shipped ? "good" : "bad" : "muted"}>
          {tick ? tick.shipped ? text.shipped : text.gap : "–"}
        </span>
      ))}
    </div>
  );
}

export function SidecarLane({ lane, scenario, step, text }: { lane: Lane; scenario: SidecarScenario; step: number; text: SidecarCopy }) {
  const view = snapshot(scenario, lane, step);
  const title = lane === "library" ? text.library : text.sidecar;
  return (
    <Card as="section" className="panel lane sidecar-lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{lane === "library" ? text.libraryNote : text.sidecarNote}</p>
      <div className="sidecar-stage">
        <ul className="sidecar-apps" aria-label={title}>
          {view.apps.map(app => <AppCard key={app.app} lane={lane} scenario={scenario} step={step}
            view={app} tick={view.ticks[step - 1]} text={text} />)}
        </ul>
        {scenario === "failure" && <Timeline view={view} text={text} />}
      </div>
      <dl className="metrics">
        {metricKeys[scenario].map(key => {
          const value = view.metrics[key] ?? 0;
          const bad = (key === "failedRequests" || key === "telemetryGap") && value > 0;
          return <div key={key}><dt>{text.metrics[key]}</dt><dd className={bad ? "bad" : undefined}>{value}</dd></div>;
        })}
      </dl>
    </Card>
  );
}
