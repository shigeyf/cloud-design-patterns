import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["検索キー", "索引", "レコード"] as const,
  metrics: [
    { label: "全件走査", unit: "行", before: changed ? control + 5 : 5, after: 0 },
    { label: "索引参照", unit: "行", before: 0, after: changed ? 1 : 0 },
  ],
  observation: "セカンダリキーの索引を使い、全件走査せず正本レコードへ到達します。",
});

const rows = [
  { id: "42", country: "JP", amount: 1200 },
  { id: "43", country: "US", amount: 900 },
  { id: "44", country: "JP", amount: 500 },
  { id: "45", country: "JP", amount: 2500 },
  { id: "46", country: "DE", amount: 700 },
];
const staleIndex: Record<string, string[]> = { JP: ["42", "44"], US: ["43"], DE: ["46"] };
export function IndexTableDemo() {
  const [key, setKey] = useState("JP");
  const [mode, setMode] = useState<"scan" | "index">("index");
  const [queried, setQueried] = useState(false);
  const [drift, setDrift] = useState(false);
  const ids = drift && mode === "index" ? staleIndex[key] : rows.filter(row => row.country === key).map(row => row.id);
  const matches = rows.filter(row => ids.includes(row.id));
  return <div className="demo index-demo">
    <Card as="section" className="panel specialized-controls">
      <Label>検索キー<NativeSelect value={key} onChange={e => { setKey(e.currentTarget.value); setQueried(false); }}><NativeSelectOption>JP</NativeSelectOption><NativeSelectOption>US</NativeSelectOption><NativeSelectOption>DE</NativeSelectOption></NativeSelect></Label>
      <Label>検索方法<NativeSelect value={mode} onChange={e => setMode(e.currentTarget.value as typeof mode)}><NativeSelectOption value="scan">全件走査</NativeSelectOption><NativeSelectOption value="index">インデックス</NativeSelectOption></NativeSelect></Label>
      <Button onClick={() => setQueried(true)}>検索</Button>
      <Button variant="outline" onClick={() => setDrift(true)}>JP索引を更新遅延にする</Button>
      <Button variant="outline" onClick={() => { setDrift(false); setQueried(false); }}>索引を同期</Button>
    </Card>
    <div className="index-board">
      <Card as="section" className="data-table panel"><h3>正本テーブル</h3>{rows.map((row, index) => <div className={`table-row ${queried && (mode === "scan" || matches.includes(row)) ? "scanned" : ""}`} style={{ "--scan": `${index * 70}ms` } as React.CSSProperties} key={row.id}>
        <span>#{row.id}</span><strong>{row.country}</strong><span>¥{row.amount}</span>
      </div>)}</Card>
      <Card as="section" className={`index-view panel ${mode === "index" ? "active" : ""}`}><h3>country_index</h3><div><span>JP</span><strong>{drift ? staleIndex.JP.join(", ") : "42, 44, 45"}</strong></div><div><span>US</span><strong>43</strong></div><div><span>DE</span><strong>46</strong></div><small className={drift ? "bad" : "muted"}>{drift ? "STALE: row 45 が未登録" : "正本と同期"}</small></Card>
      <Card as="section" className="query-result panel"><h3>結果</h3><strong>{queried ? `${matches.length} 件` : "未検索"}</strong><span>{queried ? `${mode === "scan" ? rows.length : 1} 行を調べた` : "検索キーを選択"}</span><small>{drift && mode === "index" && key === "JP" ? "索引遅延に注意" : mode === "index" ? "O(1)+対象行のみ" : "O(N) 走査"}</small></Card>
    </div>
  </div>;
}
