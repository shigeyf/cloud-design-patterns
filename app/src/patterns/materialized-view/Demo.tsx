import { useEffect, useRef, useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["注文", "集約", "読取りビュー"] as const,
  metrics: [
    { label: "要求時の結合", unit: "件", before: changed ? control : 0, after: 0 },
    { label: "事前集約", unit: "件", before: 0, after: changed ? control : 0 },
  ],
  observation: "書込み時または定期更新で検索用のビューを準備します。",
});

export function MaterializedViewDemo() {
  const [orders, setOrders] = useState(3);
  const [viewOrders, setViewOrders] = useState(3);
  const [viewPrice, setViewPrice] = useState(9000);
  const [refreshing, setRefreshing] = useState(false);
  const timer = useRef<number | null>(null);
  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);
  const stale = viewOrders !== orders;
  const add = () => setOrders(current => current + 1);
  const refresh = () => {
    setRefreshing(true);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { setViewOrders(orders); setViewPrice(orders * 3000); setRefreshing(false); timer.current = null; }, 500);
  };
  const reset = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    setOrders(3); setViewOrders(3); setViewPrice(9000); setRefreshing(false);
  };
  return <div className="demo materialized-demo">
    <section className="panel specialized-controls">
      <button className="primary" onClick={add}>注文を1件追加</button>
      <button onClick={refresh} disabled={!stale || refreshing}>{refreshing ? "再計算中" : "ビューを再計算"}</button>
      <button onClick={reset}>リセット</button>
    </section>
    <div className="materialized-board">
      <section className="source-stores panel"><h3>基底データ</h3><div><strong>Orders</strong><span>{orders} 件</span></div><div><strong>Products</strong><span>単価 ¥3,000</span></div></section>
      <section className={`refresh-pipe ${refreshing ? "refreshing" : ""}`}><strong>{refreshing ? "JOIN + GROUP" : stale ? "更新待ち" : "Fresh"}</strong><i /></section>
      <section className={`materialized-card panel ${stale ? "stale" : ""}`}><h3>Materialized View</h3><strong>売上 ¥{viewPrice.toLocaleString()}</strong><span>{viewOrders} 件</span><small>{stale ? "STALE" : "FRESH"}</small></section>
    </div>
    <section className="panel observation"><h3>{stale ? "読取りは速いが古い可能性" : "準備済みを読取り"}</h3><p>通常の検索はビューだけを読みます。基底データの更新後、再計算が完了するまで鮮度の遅延があります。</p></section>
  </div>;
}
