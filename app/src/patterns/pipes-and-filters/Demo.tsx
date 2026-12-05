import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["Validate", "Transform", "Enrich"] as const,
  metrics: [
    { label: "再利用段階", unit: "件", before: 1, after: changed ? Math.min(control, 4) : 1 },
    { label: "失敗した段階だけ再試行", unit: "件", before: 0, after: changed ? 1 : 0 },
  ],
  observation: "各段階を独立したフィルターに分け、前段から後段へ加工したメッセージを渡します。",
});

const names = ["Validate", "Normalize", "Enrich", "Route"];
export function PipesAndFiltersDemo() {
  const [queues, setQueues] = useState([4, 2, 3, 1]);
  const [delay, setDelay] = useState(2);
  const [failed, setFailed] = useState(-1);
  const [step, setStep] = useState(0);
  const advance = () => {
    setQueues(current => {
      const source = [...current];
      const next = [...current];
      for (let index = 0; index < names.length; index++) {
        if (index === failed) continue;
        if (index === delay && step % 2 === 0) continue;
        if (source[index] > 0) {
          next[index] -= 1;
          if (index + 1 < names.length) next[index + 1] += 1;
        }
      }
      return next;
    });
    setStep(current => current + 1);
  };
  return <div className="demo pipes-demo">
    <Card as="section" className="panel specialized-controls">
      <Label>遅延する段階<NativeSelect value={delay} onChange={e => setDelay(+e.currentTarget.value)}>{names.map((name, i) => <NativeSelectOption value={i} key={name}>{name}</NativeSelectOption>)}</NativeSelect></Label>
      <Label>失敗する段階<NativeSelect value={failed} onChange={e => setFailed(+e.currentTarget.value)}><NativeSelectOption value={-1}>なし</NativeSelectOption>{names.map((name, i) => <NativeSelectOption value={i} key={name}>{name}</NativeSelectOption>)}</NativeSelect></Label>
      <Button onClick={advance}>1ステップ処理</Button>
      <Button variant="outline" onClick={() => { setQueues([4, 2, 3, 1]); setStep(0); }}>リセット</Button>
    </Card>
    <div className="pipe-line">{names.map((name, index) => <div className={`filter-stage ${index === failed ? "failed" : index === delay ? "slow" : ""}`} key={name}>
      <div className="pipe-queue"><strong>{name}入力</strong><span>{queues[index]} 件</span><div>{Array.from({ length: 5 }, (_, i) => <i className={i < queues[index] ? "occupied" : ""} key={i} />)}</div></div>
      <section className="filter-node"><strong>{name}</strong><span>{index === failed ? "失敗・再試行" : index === delay ? "遅延" : "処理中"}</span></section>
      {index < names.length - 1 && <i className={step ? "pipe-flow" : ""}>→</i>}
    </div>)}</div>
    <Card as="section" className="panel observation"><h3>{failed >= 0 ? `${names[failed]} だけを再試行` : "段階ごとに観測"}</h3><p>前後の段階を巻き戻さず、失敗したフィルターだけを再試行できます。遅い段階の入力キューを見ると、どこがボトルネックかを判断できます。</p></Card>
  </div>;
}
