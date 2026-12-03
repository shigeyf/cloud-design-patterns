import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["1入口", "ルーティング規則", "複数Backend"] as const,
  metrics: [
    { label: "知るURL", unit: "件", before: changed ? control : 1, after: 1 },
    { label: "正常転送", unit: "件", before: 0, after: changed ? 1 : 0 },
  ],
  observation: "要求属性とヘルスにより同じ入口から適切なバックエンドを選びます。",
});

const endpoints = [
  { name: "日本 / v2", region: "JP", version: "v2" },
  { name: "米国 / v2", region: "US", version: "v2" },
  { name: "米国 / v1", region: "US", version: "v1" },
];
export function GatewayRoutingDemo() {
  const [region, setRegion] = useState("JP");
  const [version, setVersion] = useState("v2");
  const [down, setDown] = useState<number | null>(null);
  const [fallback, setFallback] = useState(false);
  const [routeRun, setRouteRun] = useState(0);
  const exact = endpoints.findIndex(endpoint => endpoint.region === region && endpoint.version === version);
  const selected = exact >= 0 && exact !== down ? exact : fallback ? endpoints.findIndex((endpoint, index) => index !== down && endpoint.version === version) : -1;
  return <div className="demo routing-demo">
    <section className="panel specialized-controls">
      <label>要求リージョン<select value={region} onChange={e => setRegion(e.currentTarget.value)}><option>JP</option><option>US</option></select></label>
      <label>API version<select value={version} onChange={e => setVersion(e.currentTarget.value)}><option>v2</option><option>v1</option></select></label>
      <label>障害Backend<select value={down ?? -1} onChange={e => setDown(+e.currentTarget.value < 0 ? null : +e.currentTarget.value)}>
        <option value={-1}>なし</option>{endpoints.map((e, i) => <option value={i} key={e.name}>{e.name}</option>)}
      </select></label>
      <label className="inline-check"><input type="checkbox" checked={fallback} onChange={e => setFallback(e.target.checked)} />地域条件を外すFallbackを許可</label>
      <button className="primary" onClick={() => setRouteRun(current => current + 1)}>この要求をルーティング</button>
    </section>
    <div className="routing-board">
      <div className="route-rule"><strong>https://api.example</strong><span>{region} / {version}</span></div>
      <div className="route-gateway"><strong>Front Door + API Management</strong><small>region = {region} AND version = {version}</small></div>
      <div className="routing-backends">{endpoints.map((endpoint, index) => <div className={`routing-endpoint ${down === index ? "down" : selected === index && routeRun ? "selected" : ""}`} key={endpoint.name}>
        <strong>{endpoint.name}</strong><span>{down === index ? "障害中" : selected === index && routeRun ? "ここへ転送" : "健全"}</span>{selected === index && routeRun && <i key={routeRun} className="route-request" />}
      </div>)}</div>
    </div>
    <section className="panel observation"><h3>{routeRun ? selected < 0 ? "転送先なし" : selected !== exact ? "Fallback により地域を緩和" : "ルールに一致" : "1つの入口"}</h3><p>{routeRun ? selected < 0 ? "AND条件に一致する健全なBackendがなく、Fallbackも無効です。" : selected !== exact ? `明示的なFallbackで ${endpoints[selected].name} へ転送しました。` : `${endpoints[selected].name} へ転送しました。` : "Clientは複数Backendを知らず、Gatewayの同じURLだけを利用します。"}</p></section>
  </div>;
}
