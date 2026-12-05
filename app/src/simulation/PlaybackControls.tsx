import { Button } from "@/components/ui/button";
import { useState } from "react";
import type { Language } from "../app/language";
import { revealRequestFlow } from "./revealRequestFlow";

const ja = {
  group: "再生操作", step: "ステップ", play: "再生", pause: "停止", advance: "1ステップ", reset: "リセット", playing: "自動再生中",
  announce: (step: number, summary: string) => `ステップ ${step}。${summary}`,
};

const copy = {
  ja,
  en: {
    group: "Playback controls", step: "Step", play: "Play", pause: "Pause", advance: "Next step", reset: "Reset", playing: "Playing",
    announce: (step: number, summary: string) => `Step ${step}. ${summary}`,
  },
} satisfies Record<Language, typeof ja>;

export function PlaybackControls({ step, playing, toggle, advance, reset, summary, language = "ja" }: {
  step: number;
  playing: boolean;
  toggle(): void;
  advance(): void;
  reset(): void;
  summary: string;
  language?: Language;
}) {
  const [announceStep, setAnnounceStep] = useState(false);
  const text = copy[language];

  return (
    <div className="playback" role="group" aria-label={text.group}>
      <span className="step-badge">{text.step} {String(step).padStart(2, "0")}</span>
      <div className="button-row">
        <Button type="button" onClick={event => {
          if (!playing) revealRequestFlow(event.currentTarget);
          setAnnounceStep(playing);
          toggle();
        }}>{playing ? text.pause : text.play}</Button>
        <Button variant="outline" type="button" disabled={playing} onClick={event => {
          revealRequestFlow(event.currentTarget);
          setAnnounceStep(true);
          advance();
        }}>{text.advance}</Button>
        <Button variant="outline" type="button" onClick={() => {
          setAnnounceStep(true);
          reset();
        }}>{text.reset}</Button>
      </div>
      <span className="sr-only" role="status">{playing ? text.playing : announceStep ? text.announce(step, summary) : ""}</span>
    </div>
  );
}
