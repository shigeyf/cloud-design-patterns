import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { RequestBatch } from "../../simulation/RequestBatch";
import { SettingsForm } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { shardingCopy, type ShardingText } from "./copy";
import { defaultShardingConfig, overflow, rangeLabel, shardFor, shardingModel } from "./model";
import type { Scenario, ShardingConfig, ShardingState, Strategy } from "./model";
import "./demo.css";

const scenarios: readonly Scenario[] = ["spread", "hot", "sequential"];
const strategies: readonly Strategy[] = ["hash", "range"];
const fields = [{ key: "shards", min: 2, max: 6 }, { key: "capacity", min: 3, max: 12 }] as const;

function groupKeys(keys: readonly number[]) {
  const counts = new Map<number, number>();
  for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
  return [...counts].map(([key, count]) => count > 1 ? `${key}×${count}` : String(key));
}

function StoreNode({ name, role, load, capacity, keys, text }: {
  name: string; role: string; load: number; capacity: number; keys: readonly string[]; text: ShardingText;
}) {
  const over = load > capacity;
  return (
    <div className={`sh-node${over ? " sh-over" : load > 0 ? " sh-touched" : ""}`}>
      <strong>{name}</strong>
      <span>{role}</span>
      <div className="sh-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, (load / capacity) * 100)}%` }} /></div>
      <b>{text.load(load, capacity)}</b>
      <em className="sh-badge">{over ? text.over : load === 0 ? text.idle : text.ok}</em>
      <small>{text.keys(keys)}</small>
    </div>
  );
}

function Lane({ lane, state, config, text }: {
  lane: "single" | "sharded"; state: ShardingState; config: ShardingConfig; text: ShardingText;
}) {
  const { step, keys, loads } = state;
  const { strategy, shards, capacity } = config;
  const sharded = lane === "sharded";
  const nodeLoads = sharded ? loads : [keys.length];
  const rejected = nodeLoads.reduce((sum, load) => sum + overflow(load, capacity), 0);
  const busiest = loads.indexOf(Math.max(...loads));
  const totals = state[lane];

  return (
    <Card as="section" className="panel lane sh-lane" aria-label={sharded ? text.sharded : text.single}>
      <h3>{sharded ? text.sharded : text.single}</h3>
      <p className="muted">{sharded ? text.shardedHint : text.singleHint}</p>
      <div className="sh-flow" data-request-flow={sharded ? "primary" : "baseline"}>
        <div className="sh-node sh-app">
          <strong>{sharded ? text.router : text.app}</strong>
          <span>{sharded ? text.routerRole(strategy, shards) : text.appRole}</span>
        </div>
        <div className={`sh-nodes${sharded ? "" : " sh-single"}`}>
          {nodeLoads.map((load, index) => (
            <div className="sh-cell" key={index}>
              <RequestBatch key={`${index}-${step}`} batches={[
                { count: Math.min(load, capacity), tone: "good" },
                { count: overflow(load, capacity), tone: "bad" },
              ]} />
              <StoreNode
                name={sharded ? text.shard(index) : text.store}
                role={sharded ? text.shardRole(strategy, index, rangeLabel(index, shards), shards) : text.storeRole}
                load={load} capacity={capacity} text={text}
                keys={groupKeys(sharded ? keys.filter(key => shardFor(key, strategy, shards) === index) : keys)} />
            </div>
          ))}
        </div>
      </div>
      <p className="muted">
        {step === 0 ? text.notStarted : <>
          {text.stepResult(keys.length, keys.length - rejected, rejected)}
          {sharded && <> · {text.busiest(busiest, loads[busiest], capacity)}</>}
        </>}
      </p>
      <dl className="metrics">
        <div><dt>{text.served}</dt><dd className="good">{totals.served}</dd></div>
        <div><dt>{text.rejected}</dt><dd className="bad">{totals.rejected}</dd></div>
        <div><dt>{text.peak}</dt><dd>{Math.max(...nodeLoads)}</dd></div>
      </dl>
    </Card>
  );
}

export function ShardingDemo({ language }: { language: Language; reducedMotion: boolean }) {
  const text = shardingCopy[language];
  const { config, current, configure, controls } = useSimulation(shardingModel, defaultShardingConfig, 2200);

  return (
    <div className="demo sh-demo">
      <Card className="panel sh-intro">
        <p className="sh-key-point">{text.keyPoint}</p>
        <div className="sh-selects">
          <div className="sh-select">
            <Label htmlFor="sh-scenario">{text.scenario}</Label>
            <NativeSelect id="sh-scenario" value={config.scenario} onChange={event => {
              const scenario = scenarios.find(value => value === event.currentTarget.value);
              if (scenario) configure({ ...config, scenario });
            }}>
              {scenarios.map(scenario => <NativeSelectOption key={scenario} value={scenario}>{text.scenarios[scenario][0]}</NativeSelectOption>)}
            </NativeSelect>
          </div>
          <div className="sh-select">
            <Label htmlFor="sh-strategy">{text.strategy}</Label>
            <NativeSelect id="sh-strategy" value={config.strategy} onChange={event => {
              const strategy = strategies.find(value => value === event.currentTarget.value);
              if (strategy) configure({ ...config, strategy });
            }}>
              {strategies.map(strategy => <NativeSelectOption key={strategy} value={strategy}>{text.strategies[strategy]}</NativeSelectOption>)}
            </NativeSelect>
          </div>
        </div>
        <p className="muted">{text.scenarios[config.scenario][1]}</p>
      </Card>
      <SettingsForm fields={[{ ...fields[0], label: text.shards }, { ...fields[1], label: text.capacity }]}
        applied={config} defaults={defaultShardingConfig} language={language}
        onApply={({ shards, capacity }) => configure({ ...config, shards, capacity })} />
      <PlaybackControls {...controls} language={language} summary={text.summary(current)} />
      <div className="comparison">
        <Lane lane="single" state={current} config={config} text={text} />
        <Lane lane="sharded" state={current} config={config} text={text} />
      </div>
      <Card className="panel observation">
        <h3>{text.observationTitle}</h3>
        <p>{text.observation(current, config)}</p>
      </Card>
    </div>
  );
}
