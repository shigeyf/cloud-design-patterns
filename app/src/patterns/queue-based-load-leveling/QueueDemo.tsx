import { FlowParticles } from "../../simulation/FlowParticles";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { SettingsForm } from "../../simulation/SettingsForm";
import type { NumberField } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { burstInterval, defaultQueueSettings, firstBurst, queueModel, recurringBurstStart } from "./model";
import type { QueueConfig, QueueLane, QueueSettings } from "./model";

const fields = [
  { key: "normal", label: "平常時の到着件数", min: 0, max: 30 },
  { key: "burst", label: "急増時の到着件数", min: 0, max: 30 },
  { key: "sustained", label: "継続負荷時の到着件数", min: 0, max: 30 },
  { key: "capacity", label: "キューの最大待ち件数", min: 0, max: 40 },
  { key: "processing", label: "処理能力（件／ステップ）", min: 1, max: 20 },
] as const satisfies readonly NumberField<keyof QueueSettings>[];

const defaults: QueueConfig = { scenario: "burst", settings: defaultQueueSettings };

function QueueDiagram({ lane, previous, step, processing, capacity }: {
  lane: QueueLane; previous: QueueLane | null; step: number; processing: number; capacity?: number;
}) {
  const buffered = capacity !== undefined;
  const slotCount = Math.min(capacity ?? 0, 8);
  const fromQueue = Math.min(previous?.waiting.length ?? 0, lane.completed);
  const newlyWaiting = lane.waiting.filter(arrival => arrival === step).length;
  const rejectX = buffered ? 151 : 248;
  return (
    <svg className="diagram" viewBox="0 0 500 161" aria-hidden="true">
      <path className="route" d="M112 78 H386 M377 72 L386 78 L377 84" />
      <path className="route failure-route" d={`M${rejectX} 78 V135 H361 M356 130 l10 10 m0 -10 l-10 10`} />
      <text className="diagram-caption failure-caption" x="377" y="141">拒否</text>
      <rect className="diagram-node" x="10" y="47" width="102" height="62" rx="8" />
      <text x="61" y="76" textAnchor="middle">リクエスト</text>
      <text className="diagram-caption" x="61" y="96" textAnchor="middle">到着</text>
      {buffered && <>
        <path className="route" d="M164 72 L173 78 L164 84" />
        <rect className={`diagram-queue ${capacity > 0 && lane.waiting.length >= capacity ? "queue-full" : ""}`} x="174" y="25" width="152" height="87" rx="8" />
        <text x="250" y="48" textAnchor="middle">待ち行列</text>
        {Array.from({ length: slotCount }, (_, index) => (
          <rect className={`slot${index < lane.waiting.length ? " filled" : ""}`} key={index}
            x={199 + (index % 4) * 28} y={57 + Math.floor(index / 4) * 14} width="18" height="10" rx="2" />
        ))}
        <text className="diagram-caption" x="250" y="102" textAnchor="middle">
          {lane.waiting.length} / {capacity} 件{capacity > 0 && lane.waiting.length >= capacity ? " · FULL" : ""}
        </text>
      </>}
      <rect className="diagram-node" x="386" y="47" width="104" height="62" rx="8" />
      <text x="438" y="73" textAnchor="middle">ワーカー</text>
      <text className="diagram-caption" x="438" y="96" textAnchor="middle">{processing} 件 / 回</text>
      {previous && <g key={step}>
        <FlowParticles count={lane.completed - fromQueue} points={[[112, 78], [386, 78]]} tone="good" />
        <FlowParticles count={fromQueue} points={[[326, 78], [386, 78]]} tone="good" />
        <FlowParticles count={newlyWaiting} points={[[112, 78], [177, 78], [210, 62]]} tone="wait" />
        <FlowParticles count={lane.rejected} points={[[112, 78], [rejectX, 78], [rejectX, 135], [361, 135]]} tone="bad" />
      </g>}
    </svg>
  );
}

function Lane({ title, lane, previous, step, processing, capacity }: {
  title: string; lane: QueueLane; previous: QueueLane | null; step: number; processing: number; capacity?: number;
}) {
  return (
    <section className="panel lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{capacity === undefined
        ? "そのステップで処理できない分は拒否。"
        : `待機は最大 ${capacity} 件。上限を超えた新規分は拒否。`}</p>
      <QueueDiagram lane={lane} previous={previous} step={step} processing={processing} capacity={capacity} />
      <p>このステップ：<span className="good">完了 {lane.completed} 件</span> ／ <span className="bad">拒否 {lane.rejected} 件</span></p>
      <dl className="metrics">
        <div><dt>完了累計</dt><dd className="good">{lane.totalCompleted} 件</dd></div>
        <div><dt>拒否累計</dt><dd className="bad">{lane.totalRejected} 件</dd></div>
        <div><dt>現在の待ち</dt><dd className="wait">{lane.waiting.length} 件</dd></div>
        <div><dt>最古の待ち</dt><dd className="wait">{lane.waiting.length ? `${step - lane.waiting[0]} ステップ` : "なし"}</dd></div>
      </dl>
      <p className="particle-legend">
        <span className="good">● 完了</span>
        {capacity !== undefined && <span className="wait">● 待機</span>}
        <span className="bad">● 拒否</span>
      </p>
    </section>
  );
}

function observation(current: ReturnType<typeof queueModel.initial>, previous: ReturnType<typeof queueModel.initial> | null, settings: QueueSettings) {
  if (current.step === 0) return "シナリオを選び、「再生」か「1ステップ」から始めてください。";
  if (current.direct.rejected && settings.capacity === 0) return "待機枠が0件なので、左右とも処理しきれない分を拒否しました。";
  if (current.buffered.rejected) return "処理枠と待機枠が埋まり、キューありでも新規受付を拒否しました。";
  if (current.direct.rejected) return "キューなしでは余った分を拒否し、キューありでは後のステップで処理するために待機させました。";
  if (current.buffered.waiting.length) {
    return current.arrivals < settings.processing
      ? "空いた処理枠で待ち行列が少しずつ短くなります。"
      : "到着件数が処理能力と同じなので、待ち件数は減りません。";
  }
  if (previous?.buffered.waiting.length) return "待ち行列が空に戻りました。キューは処理を速めず、時間をかけて負荷を吸収します。";
  return "このステップは両方式とも新しいリクエストを待たせずに処理できました。";
}

export function QueueDemo() {
  const { config, current, previous, configure, controls } = useSimulation(queueModel, defaults);
  const { scenario, settings } = config;
  const { step, arrivals, totalArrivals, direct, buffered } = current;
  const profile = scenario === "burst"
    ? `通常 ${settings.normal} 件。ステップ ${firstBurst}、${recurringBurstStart}、以降 ${burstInterval} ステップごとに、その回だけ ${settings.burst} 件。`
    : `通常 ${settings.normal} 件。ステップ ${firstBurst} から毎回 ${settings.sustained} 件。`;
  return (
    <div className="demo">
      <div className="panel">
        <div className="field">
          <label htmlFor="queue-scenario">負荷シナリオ</label>
          <select id="queue-scenario" value={scenario}
            onChange={event => configure({ ...config, scenario: event.currentTarget.value === "sustained" ? "sustained" : "burst" })}>
            <option value="burst">一時的な急増</option>
            <option value="sustained">継続過負荷</option>
          </select>
        </div>
      </div>
      <SettingsForm fields={fields} applied={settings} defaults={defaultQueueSettings} onApply={values => configure({ scenario, settings: values })} />
      <PlaybackControls {...controls}
        summary={`各方式に ${arrivals} 件到着。キューなしで ${direct.rejected} 件拒否。キューありで ${buffered.waiting.length} 件待機、${buffered.rejected} 件拒否。`} />
      <div className="panel traffic">
        <strong>各方式に {arrivals} 件到着（累計 {totalArrivals} 件）</strong>
        <span className="muted">処理能力は各 {settings.processing} 件／ステップ。{profile}</span>
      </div>
      <div className="comparison">
        <Lane title="キューなし" lane={direct} previous={previous?.direct ?? null} step={step} processing={settings.processing} />
        <Lane title="キューあり" lane={buffered} previous={previous?.buffered ?? null} step={step} processing={settings.processing} capacity={settings.capacity} />
      </div>
      <div className="panel observation">
        <h3>ここに注目</h3>
        <p>{observation(current, previous, settings)}</p>
      </div>
    </div>
  );
}
