import { ConceptDemo } from "../ConceptDemo";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => {
  const event = changed ? 1 : 0;
  const value = (base: number, controlFactor: number, eventFactor: number) => Math.max(0, base + controlFactor * control + eventFactor * event);
  const round = (value: number) => Math.round(Math.min(100, value));
  return {
    stages: ["Event Grid","Functions","Logic Apps"] as const,
    metrics: [
      {
        label: "中央調整が必要",
        unit: "件",
        before: round(value(1, 1, 1)),
        after: round(value(0, 0, 0)),
      },
      {
        label: "独立して反応",
        unit: "件",
        before: round(value(0, 0, 0)),
        after: round(value(1, 1, 1)),
      }
    ],
    observation: "各サービスが独立してイベントに反応。同じ入力で「中央調整が必要」と「独立して反応」の変化を比較してください。",
  };
};

export function ChoreographyDemo() {
  return <ConceptDemo scenario={{ control: "参加サービス数", without: "中央から各サービスへ直接指示", withPattern: "各サービスが独立してイベントに反応" }} model={model} />;
}
