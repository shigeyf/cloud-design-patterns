import { FlowParticles } from "../../simulation/FlowParticles";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { SettingsForm } from "../../simulation/SettingsForm";
import type { NumberField } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { breakerModel, defaultBreakerSettings, outageStart } from "./model";
import type { BreakerSettings, Calls } from "./model";

const fields = [
  { key: "threshold", label: "連続失敗のしきい値（回）", min: 1, max: 10 },
  { key: "cooldown", label: "遮断するステップ数", min: 1, max: 12 },
  { key: "outage", label: "障害が続くステップ数", min: 1, max: 30 },
] as const satisfies readonly NumberField<keyof BreakerSettings>[];

const phaseLabels = { closed: "閉：通常転送", open: "開：遮断", "half-open": "半開：試験呼び出し" };
const outcomes = { success: "転送成功", failure: "転送したがバックエンドで失敗", blocked: "転送せず遮断" };

function Diagram({ guarded, calls, step, backendDown, phase }: {
  guarded: boolean; calls: Calls; step: number; backendDown: boolean;
  phase: "closed" | "open" | "half-open";
}) {
  return (
    <svg className="diagram" viewBox="0 0 500 161" aria-hidden="true">
      <path className="route" d="M118 72 H360 M351 66 L360 72 L351 78" />
      {guarded && <>
        <path className="route failure-route" d="M250 96 V134 H360 M355 129 l10 10 m0 -10 l-10 10" />
        <text className="diagram-caption failure-caption" x="375" y="140">遮断</text>
        <rect className={`diagram-queue breaker-state breaker-${phase}`} x="166" y="36" width="166" height="72" rx="8" />
        <text x="249" y="63" textAnchor="middle">{phase === "closed" ? "CLOSED" : phase === "open" ? "OPEN" : "HALF-OPEN"}</text>
        <text className="diagram-caption" x="249" y="86" textAnchor="middle">
          {phase === "closed" ? "通常転送" : phase === "open" ? "回路を開いて遮断" : "1件だけ試験"}
        </text>
      </>}
      <rect className="diagram-node" x="10" y="46" width="108" height="52" rx="8" />
      <text x="64" y="78" textAnchor="middle">要求</text>
      <rect className={`diagram-node backend-node ${backendDown ? "backend-down" : "backend-healthy"}`} x="360" y="46" width="130" height="52" rx="8" />
      <text x="425" y="68" textAnchor="middle">バックエンド</text>
      <text className="diagram-caption" x="425" y="90" textAnchor="middle">{backendDown ? "障害中" : "正常"}</text>
      {calls.last && <g key={step}>
        <FlowParticles
          points={calls.last === "blocked"
            ? [[118, 72], [250, 72], [250, 134], [360, 134]]
            : [[118, 72], [360, 72]]}
          tone={calls.last === "success" ? "good" : "bad"} />
      </g>}
    </svg>
  );
}

function Lane({ title, calls, step, status, guarded = false, backendDown, phase }: {
  title: string; calls: Calls; step: number; status: string; guarded?: boolean; backendDown: boolean;
  phase: "closed" | "open" | "half-open";
}) {
  const tone = calls.last === null ? "muted" : calls.last === "success" ? "good" : "bad";
  return (
    <section className="panel lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{status}</p>
      <Diagram guarded={guarded} calls={calls} step={step} backendDown={backendDown} phase={phase} />
      <p>このステップ：<span className={tone}>{calls.last ? outcomes[calls.last] : "未実行"}</span></p>
      <dl className="metrics">
        <div><dt>転送累計</dt><dd>{calls.forwarded} 件</dd></div>
        <div><dt>失敗累計</dt><dd className="bad">{calls.failed} 件</dd></div>
        <div><dt>遮断累計</dt><dd className="wait">{calls.blocked} 件</dd></div>
      </dl>
    </section>
  );
}

function observation(state: ReturnType<typeof breakerModel.initial>) {
  if (!state.attemptedPhase) return "ステップ4からの障害に備えて、両方式がバックエンドへどうアクセスするかを比べます。";
  if (state.attemptedPhase === "open") {
    return state.backendDown
      ? "遮断中はバックエンドに転送しません。遮断なしでは障害中も転送し、失敗が続きます。"
      : "バックエンドは復旧しましたが、設定した遮断期間が終わるまでは転送しません。";
  }
  if (state.attemptedPhase === "half-open") {
    return state.protected.last === "success"
      ? "試験呼び出しに成功しました。次のステップから通常転送に戻ります。"
      : "試験呼び出しが失敗しました。再び遮断期間に入ります。";
  }
  if (state.nextCircuit.phase === "open") return "連続失敗がしきい値に達しました。次のステップから遮断します。";
  if (state.backendDown) return "バックエンドで失敗が発生しました。連続失敗がしきい値に達するまでは転送します。";
  return "バックエンドは正常です。両方式で呼び出しが成功しました。";
}

export function BreakerDemo() {
  const { config, current, configure, controls } = useSimulation(breakerModel, defaultBreakerSettings);
  const { step, backendDown, direct, attemptedPhase, nextCircuit } = current;
  return (
    <div className="demo">
      <SettingsForm fields={fields} applied={config} defaults={defaultBreakerSettings} onApply={configure} />
      <PlaybackControls {...controls}
        summary={step === 0 ? "開始前です。" : `対照側の転送は累計 ${direct.forwarded} 件。ブレーカーによる遮断は累計 ${current.protected.blocked} 件。${observation(current)}`} />
      <div className="panel traffic">
        <strong className={backendDown ? "bad" : "good"}>バックエンド：{backendDown ? "障害中" : "正常"}</strong>
        <span className="muted">毎ステップ各方式に1件。ステップ {outageStart} から {config.outage} ステップの間、転送された要求は失敗します。</span>
      </div>
      <div className="comparison">
        <Lane title="遮断なし" calls={direct} step={step} status="障害中も毎回バックエンドへ転送。" backendDown={backendDown} phase="closed" />
        <Lane title="遮断あり" calls={current.protected} step={step} guarded
          backendDown={backendDown} phase={attemptedPhase ?? nextCircuit.phase}
          status={attemptedPhase
            ? `今回：${phaseLabels[attemptedPhase]} ／ 次回：${phaseLabels[nextCircuit.phase]}`
            : `開始時：${phaseLabels[nextCircuit.phase]}`} />
      </div>
      <div className="panel observation">
        <h3>ここに注目</h3>
        <p>{observation(current)}</p>
      </div>
    </div>
  );
}
