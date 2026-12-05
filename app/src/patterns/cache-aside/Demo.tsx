import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { FlowParticles } from "../../simulation/FlowParticles";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["App Service", "Redis lookup", "SQL"] as const,
  metrics: [
    { label: "データベース読取り", unit: "回", before: 10, after: Math.max(1, 10 - control) },
    { label: "キャッシュヒット", unit: "件", before: 0, after: changed ? control : 0 },
  ],
  observation: "キャッシュを先に参照し、ミスしたときだけデータベースから読み込みます。",
});

type Phase = "idle" | "hit" | "miss" | "filled" | "expired" | "stale" | "invalidated";
type State = { dbVersion: number; cacheVersion: number | null; ttl: number; age: number; phase: Phase; hits: number; misses: number };
const initialState = (ttl: number): State => ({ dbVersion: 1, cacheVersion: null, ttl, age: 0, phase: "idle", hits: 0, misses: 0 });

export function CacheAsideDemo() {
  const [ttl, setTtl] = useState(5);
  const [invalidate, setInvalidate] = useState(true);
  const [state, setState] = useState<State>(() => initialState(ttl));
  const cacheValid = state.cacheVersion !== null && state.age <= state.ttl;
  const stale = state.cacheVersion !== null && state.cacheVersion !== state.dbVersion;

  const read = () => setState(current => {
    if (current.cacheVersion !== null && current.age <= current.ttl) {
      return { ...current, phase: current.cacheVersion !== current.dbVersion ? "stale" : "hit", hits: current.hits + 1 };
    }
    return { ...current, cacheVersion: current.dbVersion, age: 0, phase: "miss", misses: current.misses + 1 };
  });

  return (
    <div className="demo cache-demo">
      <Card as="section" className="panel specialized-controls">
        <Label>TTL<Input type="range" min="1" max="10" value={ttl} onChange={event => {
          const next = +event.currentTarget.value; setTtl(next); setState(initialState(next));
        }} /><strong>{ttl} step</strong></Label>
        <Label className="inline-check"><Input type="checkbox" checked={invalidate} onChange={event => setInvalidate(event.currentTarget.checked)} />DB更新時にキャッシュを無効化</Label>
        <div className="button-row">
          <Button type="button" onClick={read}>同じキーを読む</Button>
          <Button variant="outline" type="button" onClick={() => setState(current => ({ ...current, age: current.ttl + 1, phase: "expired" }))}>TTLを経過</Button>
          <Button variant="outline" type="button" onClick={() => setState(current => ({
            ...current,
            dbVersion: current.dbVersion + 1,
            cacheVersion: invalidate ? null : current.cacheVersion,
            phase: invalidate ? "invalidated" : "stale",
          }))}>DBを更新</Button>
          <Button variant="outline" type="button" onClick={() => setState(initialState(ttl))}>リセット</Button>
        </div>
      </Card>
      <Card className="cache-visual panel">
        <div className="cache-app cache-node"><strong>App Service</strong><span>キー: product:42</span></div>
        <svg viewBox="0 0 760 270" className="diagram cache-diagram" aria-hidden="true">
          <path className="route" d="M140 82 H330 M321 76 L330 82 L321 88" />
          <path className={`route cache-hit ${state.phase === "hit" || state.phase === "stale" ? "active" : ""}`} d="M330 95 H145 M154 89 L145 95 L154 101" />
          <path className={`route cache-miss ${state.phase === "miss" || state.phase === "filled" ? "active" : ""}`} d="M380 113 V218 M374 208 L380 218 L386 208" />
          <path className={`route cache-fill ${state.phase === "miss" || state.phase === "filled" ? "active" : ""}`} d="M420 218 V113 M414 123 L420 113 L426 123" />
          <rect className={`diagram-node ${cacheValid ? "cache-hot" : ""} ${stale ? "cache-stale" : ""}`} x="330" y="42" width="140" height="75" rx="10" />
          <text x="400" y="69" textAnchor="middle">Redis キャッシュ</text>
          <text className="diagram-caption" x="400" y="91" textAnchor="middle">
            {state.cacheVersion === null ? "空" : `v${state.cacheVersion} / TTL ${state.age}/${state.ttl}`}
          </text>
          <rect className="diagram-node database-node" x="330" y="205" width="140" height="54" rx="10" />
          <text x="400" y="238" textAnchor="middle">SQL v{state.dbVersion}</text>
          <text className="diagram-caption cache-label" x="235" y="65">{state.phase === "hit" ? "HIT" : state.phase === "miss" ? "MISS" : "1. まずキャッシュ"}</text>
          <text className="diagram-caption cache-label" x="470" y="164">{state.phase === "miss" || state.phase === "filled" ? "2. DB読取り" : "DB"}</text>
          <text className="diagram-caption cache-label" x="500" y="196">{state.phase === "miss" || state.phase === "filled" ? "3. SETしてTTL開始" : ""}</text>
          {(state.phase === "hit" || state.phase === "stale") && <FlowParticles points={[[140, 82], [330, 82], [330, 95], [145, 95]]} tone={state.phase === "stale" ? "bad" : "good"} />}
          {(state.phase === "miss" || state.phase === "filled") && <>
            <FlowParticles points={[[140, 82], [330, 82], [380, 113], [380, 218]]} tone="wait" />
            <FlowParticles points={[[420, 218], [420, 113], [330, 95], [145, 95]]} tone="good" />
          </>}
        </svg>
      </Card>
      <dl className="metrics">
        <div><dt>キャッシュ状態</dt><dd className={state.phase === "stale" ? "bad" : cacheValid ? "good" : "wait"}>{stale ? "STALE" : cacheValid ? "HIT可能" : "空 / 期限切れ"}</dd></div>
        <div><dt>ヒット累計</dt><dd className="good">{state.hits}</dd></div>
        <div><dt>ミス累計</dt><dd className="wait">{state.misses}</dd></div>
        <div><dt>TTL経過</dt><dd>{state.age} / {state.ttl} step</dd></div>
      </dl>
      <Card as="section" className="panel observation">
        <h3>今回の経路</h3>
        <p>{state.phase === "hit" ? "HIT：SQLを読まず、Redisの値をApp Serviceへ直接返しました。" :
          state.phase === "miss" ? "MISS：SQLから読み、同じ値をRedisへ格納してからApp Serviceへ返しました。" :
          state.phase === "expired" ? "期限切れ：次の読み取りはMISSになり、SQLから再読み込みします。" :
          state.phase === "invalidated" ? "更新：DBの新しい版を有効にし、古いキャッシュ値を無効化しました。" :
          stale ? "STALE：DBは更新済みですが、無効化しなかったためRedisから古い版が返ります。" :
          "同じキーを読んで、HIT / MISS の経路を比較してください。"}</p>
      </Card>
    </div>
  );
}
