import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMemo, useState } from "react";
export type ConceptScenario = {
  control: string;
  without: string;
  withPattern: string;
};

export type Reading = { label: string; before: number; after: number; unit: string };
export type ConceptResult = {
  metrics: readonly Reading[];
  stages: readonly [string, string, string];
  observation: string;
};
export type ConceptModel = (control: number, event: boolean) => ConceptResult;
type State = { elapsed: number; event: boolean; history: readonly string[] };

export function ConceptDemo({ scenario, model }: { scenario: ConceptScenario; model: ConceptModel }) {
  const [load, setLoad] = useState(5);
  const [state, setState] = useState<State>({ elapsed: 0, event: false, history: [] });
  const result = useMemo(() => model(load, state.event), [load, model, state.event]);
  const metrics = result.metrics;
  const max = Math.max(1, ...metrics.flatMap(metric => [metric.before, metric.after]));
  const action = () => setState(current => {
    const event = !current.event;
    return {
      elapsed: current.elapsed + 1,
      event,
      history: [`STEP ${current.elapsed + 1}: ${event ? "高負荷・障害・不正要求を発生" : "平常状態へ戻す"}`, ...current.history].slice(0, 5),
    };
  });

  return (
    <div className="demo concept-demo">
      <Card className="panel concept-controls">
        <Label>
          負荷・障害・変更の強さ
          <Input type="range" min="1" max="10" value={load} onChange={event => setLoad(Number(event.currentTarget.value))} />
          <strong>{load}</strong>
        </Label>
        <p className="muted">このページの観察点：{scenario.control}</p>
        <div className="button-row">
          <Button variant="outline" type="button" onClick={action}>{state.event ? "基準状態へ戻す" : "変更を試す"}</Button>
          <Button variant="outline" type="button" onClick={() => setState({ elapsed: 0, event: false, history: [] })}>リセット</Button>
        </div>
      </Card>
      <div className="comparison">
        {[{ title: "パターンなし", explanation: scenario.without, key: "before" as const }, { title: "パターンあり", explanation: scenario.withPattern, key: "after" as const }].map((side) => (
          <Card as="section" className="panel lane" key={side.key} aria-label={side.title}>
            <h3>{side.title}</h3>
            <p className="muted">{side.explanation}</p>
            <div className={`concept-route ${state.event ? "is-active" : ""}`}>
              <span>{result.stages[0]}</span><span aria-hidden="true">→</span><span>{result.stages[1]}</span><span aria-hidden="true">→</span><span>{result.stages[2]}{side.key === "before" ? "（なし）" : ""}</span>
              {state.elapsed > 0 && <i key={`${state.elapsed}-${load}-${side.key}`} className={`concept-request ${side.key}`} aria-hidden="true" />}
            </div>
            <dl className="metrics concept-metrics">
              {metrics.map(metric => (
                <div key={metric.label}>
                  <dt>{metric.label}</dt>
                  <dd className={side.key === "after" ? "good" : "bad"}>
                    {metric[side.key]} {metric.unit}
                    <span className="meter" aria-hidden="true"><span style={{ width: `${metric[side.key] / max * 100}%` }} /></span>
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
        ))}
      </div>
      <Card as="section" className="panel observation">
        <h3>何が変わったか</h3>
        <p>{state.event
          ? result.observation
          : "「変更を試す」を選ぶと、同じ入力でパターンあり・なしを比べられます。"}</p>
        <ol className="history" aria-label="操作履歴">{state.history.map(item => <li key={item}>{item}</li>)}</ol>
      </Card>
    </div>
  );
}
