import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { patterns, resiliencePatterns } from "../patterns";
import { AzureArchitecture } from "./architecture";
import type { Pattern } from "./pattern";
import { ThemePicker } from "./ThemePicker";
import { appName, appText, categoryLabel, type Language } from "./language";

const home = "#/";
const patternLink = (id: string) => `#/patterns/${id}`;
const currentHash = () => window.location.hash;
function subscribe(notify: () => void) {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)");
const readReducedMotion = () => reducedMotion().matches;
function subscribeMotion(notify: () => void) {
  const preference = reducedMotion();
  preference.addEventListener("change", notify);
  return () => preference.removeEventListener("change", notify);
}

function Catalog({ language }: { language: Language }) {
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(true);
  const [searchExpanded, setSearchExpanded] = useState(true);
  const text = appText[language];
  const englishView = language === "en";
  const normalized = query.trim().toLocaleLowerCase();
  const searching = normalized.length > 0;
  const filtered = resiliencePatterns.filter(pattern =>
    `${pattern.title} ${pattern.englishTitle} ${pattern.summary} ${pattern.english.summary}`
      .toLocaleLowerCase().includes(normalized));
  return (
    <>
      <h1>{text.heading}</h1>
      <p className="lead catalog-intro">{text.lead}</p>
      <section className="catalog-group" aria-labelledby="resilience-heading">
        <div className="catalog-tools panel">
          <label>{text.search}<input type="search" value={query} onChange={event => {
            setQuery(event.currentTarget.value);
            setSearchExpanded(true);
          }} /></label>
          <span className="coverage">{text.count(resiliencePatterns.length)}</span>
        </div>
        <p className="muted" role="status">{searching ? text.shown(filtered.length) : ""}</p>
        <details className="catalog-accordion panel" open={searching ? searchExpanded : expanded}>
          <summary onClick={event => {
            event.preventDefault();
            if (searching) setSearchExpanded(open => !open);
            else setExpanded(open => !open);
          }}><h2 id="resilience-heading">{text.resilience}</h2></summary>
          {filtered.length > 0 && (
            <ul className="catalog">
              {filtered.map(({ id, title, englishTitle, summary, english }) => (
                <li className="panel" key={id}>
                  <h3><a href={patternLink(id)}>{englishView ? englishTitle : title}</a></h3>
                  <p className="english-title" lang={englishView ? "ja" : "en"}>{englishView ? title : englishTitle}</p>
                  <p className="muted">{englishView ? english.summary : summary}</p>
                </li>
              ))}
            </ul>
          )}
        </details>
      </section>
    </>
  );
}

function Detail({ pattern, language }: { pattern: Pattern; language: Language }) {
  const { Demo } = pattern;
  const [motionOverride, setMotionOverride] = useState<boolean | null>(null);
  const prefersReducedMotion = useSyncExternalStore(subscribeMotion, readReducedMotion);
  const showMotion = motionOverride ?? !prefersReducedMotion;
  const text = appText[language];
  const english = language === "en";
  const translation = english ? pattern.english : undefined;
  const contentLanguage = translation ? "en" : "ja";
  const content = translation ?? pattern;
  return (
    <article>
      <a className="back" href={home}>← {text.back}</a>
      <h1>{english ? pattern.englishTitle : pattern.title}</h1>
      <p className="english-title">
        <span lang={english ? "ja" : "en"}>{english ? pattern.title : pattern.englishTitle}</span> · {categoryLabel(pattern.category, language)}
      </p>
      {english && !pattern.english && <p className="lead">{text.legacy}</p>}
      <p className="lead" lang={contentLanguage}>{content.summary}</p>
      <section className="detail-section" aria-labelledby="objectives-heading">
        <h2 id="objectives-heading">{text.objectives}</h2>
        <ul lang={contentLanguage}>{content.objectives.map(objective => <li key={objective}>{objective}</li>)}</ul>
      </section>
      <section className="detail-section" aria-labelledby="demo-heading">
        <h2 id="demo-heading">{text.demo}</h2>
        <label className="motion-toggle panel">
          <input type="checkbox" checked={showMotion} onChange={event => setMotionOverride(event.currentTarget.checked)} />
          {text.motion}
        </label>
        <div className={showMotion ? "motion-enabled" : "motion-disabled"} lang={contentLanguage}>
          <Demo language={contentLanguage} />
        </div>
      </section>
      <AzureArchitecture architecture={content.architecture} heading={text.architecture} language={contentLanguage} />
      <section className="detail-section" aria-labelledby="notes-heading">
        <h2 id="notes-heading">{text.notes}</h2>
        <ul lang={contentLanguage}>{content.notes.map(note => <li key={note}>{note}</li>)}</ul>
        <ul className="references" lang={contentLanguage}>
          {content.references.map(({ label, url }) => <li key={url}><a href={url}>{label}</a></li>)}
        </ul>
      </section>
    </article>
  );
}

export function App() {
  const hash = useSyncExternalStore(subscribe, currentHash);
  const [language, setLanguage] = useState<Language>("ja");
  const text = appText[language];
  const onHome = hash === "" || hash === home;
  const pattern = patterns.find(({ id }) => patternLink(id) === hash);
  const main = useRef<HTMLElement>(null);
  const previousHash = useRef(hash);
  const title = pattern ? language === "en" ? pattern.englishTitle : pattern.title : onHome ? text.heading : text.notFound;

  useLayoutEffect(() => {
    document.documentElement.lang = language;
    document.title = `${title} | ${appName}`;
    if (previousHash.current !== hash) {
      previousHash.current = hash;
      main.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }, [hash, language, title]);

  return (
    <div className="page">
      <header className="site-header">
        <a className="brand" href={home} lang="en">{appName}</a>
        <div className="header-controls">
          <label className="icon-control language-picker" title={text.languageLabel}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="1.7" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <ellipse cx="12" cy="12" rx="4" ry="9" />
              <path d="M3 12h18" />
            </svg>
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor"
              strokeWidth="1.5" aria-hidden="true">
              <path d="m3 4.5 3 3 3-3" />
            </svg>
            <select aria-label={text.languageLabel} value={language}
              onChange={event => setLanguage(event.currentTarget.value === "en" ? "en" : "ja")}>
              <option value="ja" lang="ja">日本語</option>
              <option value="en" lang="en">English</option>
            </select>
          </label>
          <ThemePicker language={language} />
        </div>
      </header>
      <main ref={main} tabIndex={-1}>
        {onHome ? <Catalog language={language} /> : pattern ? <Detail key={pattern.id} pattern={pattern} language={language} /> : (
          <>
            <h1>{title}</h1>
            <p className="lead">{text.choose}</p>
            <a className="back" href={home}>← {text.back}</a>
          </>
        )}
      </main>
    </div>
  );
}
