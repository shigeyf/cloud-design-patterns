import { useState } from "react";

export function PlaybackControls({ step, playing, toggle, advance, reset, summary }: {
  step: number;
  playing: boolean;
  toggle(): void;
  advance(): void;
  reset(): void;
  summary: string;
}) {
  const [announceStep, setAnnounceStep] = useState(false);

  return (
    <div className="playback" role="group" aria-label="再生操作">
      <span className="step-badge">STEP {String(step).padStart(2, "0")}</span>
      <div className="button-row">
        <button className="primary" type="button" onClick={() => {
          setAnnounceStep(playing);
          toggle();
        }}>{playing ? "停止" : "再生"}</button>
        <button type="button" disabled={playing} onClick={() => {
          setAnnounceStep(true);
          advance();
        }}>1ステップ</button>
        <button type="button" onClick={() => {
          setAnnounceStep(true);
          reset();
        }}>リセット</button>
      </div>
      <span className="sr-only" role="status">{playing ? "自動再生中" : announceStep ? `ステップ ${step}。${summary}` : ""}</span>
    </div>
  );
}
