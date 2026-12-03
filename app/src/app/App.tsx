import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { patterns } from "../patterns";
import { AzureArchitecture } from "./architecture";
import type { Pattern } from "./pattern";
import { ThemePicker } from "./ThemePicker";

const home = "#/";
const patternLink = (id: string) => `#/patterns/${id}`;
const currentHash = () => window.location.hash;
function subscribe(notify: () => void) {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
}

function Catalog() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const categories = [...new Set(patterns.map(pattern => pattern.category))];
  const normalized = query.trim().toLocaleLowerCase();
  const filtered = patterns.filter(pattern =>
    (category === "all" || category === pattern.category) &&
    `${pattern.title} ${pattern.englishTitle} ${pattern.summary}`.toLocaleLowerCase().includes(normalized));
  return (
    <>
      <h1>クラウドデザインパターン</h1>
      <p className="lead">リクエストの流れを動かしながら、パターンが解く課題と Azure での構成を学べます。</p>
      <div className="catalog-tools panel">
        <label>パターンを検索<input type="search" value={query} onChange={event => setQuery(event.currentTarget.value)} /></label>
        <label>分野<select value={category} onChange={event => setCategory(event.currentTarget.value)}>
          <option value="all">すべて</option>
          {categories.map(value => <option key={value} value={value}>{value}</option>)}
        </select></label>
        <span className="coverage">{patterns.length} / 45 実装済み</span>
      </div>
      <p className="muted">{filtered.length} 件を表示</p>
      <ul className="catalog">
        {filtered.map(({ id, title, englishTitle, summary, category: group, wave }) => (
          <li className="panel" key={id}>
            <span className="catalog-meta">{group} · Wave {wave === 0 ? "初版" : wave}</span>
            <h2><a href={patternLink(id)}>{title}</a></h2>
            <p className="english-title">{englishTitle}</p>
            <p className="muted">{summary}</p>
          </li>
        ))}
      </ul>
    </>
  );
}

function Detail({ pattern }: { pattern: Pattern }) {
  const { Demo } = pattern;
  const [showMotion, setShowMotion] = useState(true);
  return (
    <article>
      <a className="back" href={home}>← パターン一覧</a>
      <h1>{pattern.title}</h1>
      <p className="english-title">{pattern.englishTitle} · {pattern.category}</p>
      <p className="lead">{pattern.summary}</p>
      <section className="detail-section" aria-labelledby="objectives-heading">
        <h2 id="objectives-heading">このデモで学ぶこと</h2>
        <ul>{pattern.objectives.map(objective => <li key={objective}>{objective}</li>)}</ul>
      </section>
      <section className="detail-section" aria-labelledby="demo-heading">
        <h2 id="demo-heading">操作デモ</h2>
        <label className="motion-toggle panel">
          <input type="checkbox" checked={showMotion} onChange={event => setShowMotion(event.currentTarget.checked)} />
          リクエストの動きを表示
        </label>
        <div className={showMotion ? "motion-enabled" : "motion-disabled"}>
          <Demo />
        </div>
      </section>
      <AzureArchitecture architecture={pattern.architecture} />
      <section className="detail-section" aria-labelledby="notes-heading">
        <h2 id="notes-heading">設計上の注意と参考資料</h2>
        <ul>{pattern.notes.map(note => <li key={note}>{note}</li>)}</ul>
        <ul className="references">{pattern.references.map(({ label, url }) => <li key={url}><a href={url}>{label}</a></li>)}</ul>
      </section>
    </article>
  );
}

export function App() {
  const hash = useSyncExternalStore(subscribe, currentHash);
  const onHome = hash === "" || hash === home;
  const pattern = patterns.find(({ id }) => patternLink(id) === hash);
  const main = useRef<HTMLElement>(null);
  const previousHash = useRef(hash);
  const title = pattern?.title ?? (onHome ? "クラウドデザインパターン" : "パターンが見つかりません");

  useLayoutEffect(() => {
    document.title = `${title} | Cloud Pattern Lab`;
    if (previousHash.current !== hash) {
      previousHash.current = hash;
      main.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }, [hash, title]);

  return (
    <div className="page">
      <header className="site-header">
        <a className="brand" href={home}>Cloud Pattern Lab</a>
        <ThemePicker />
      </header>
      <main ref={main} tabIndex={-1}>
        {onHome ? <Catalog /> : pattern ? <Detail key={pattern.id} pattern={pattern} /> : (
          <>
            <h1>{title}</h1>
            <p className="lead">一覧から学習するパターンを選んでください。</p>
            <a className="back" href={home}>← パターン一覧</a>
          </>
        )}
      </main>
    </div>
  );
}
