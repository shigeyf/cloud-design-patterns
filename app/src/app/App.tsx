import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { homeGroups, patterns } from "../patterns";
import { AzureArchitecture } from "./architecture";
import { DemoLoader } from "./DemoLoader";
import { LanguagePicker } from "./LanguagePicker";
import type { Pattern } from "./pattern";
import { setAnimationEnabled, useAnimationPreference } from "./motion";
import { ThemePicker } from "./ThemePicker";
import { appName, appText, categoryLabel, resolveLanguage, type Language } from "./language";

const home = "#/";
const patternLink = (id: string) => `#/patterns/${id}`;
const currentHash = () => window.location.hash;
function subscribe(notify: () => void) {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
}

type CatalogState = { query: string; collapsed: readonly string[]; searchCollapsed: readonly string[] };

function Catalog({ language, state, setState }: {
  language: Language; state: CatalogState; setState: (state: CatalogState) => void;
}) {
  const { query, collapsed, searchCollapsed } = state;
  const text = appText[language];
  const englishView = language === "en";
  const normalized = query.trim().toLocaleLowerCase();
  const searching = normalized.length > 0;
  const groups = homeGroups
    .map(group => ({
      ...group,
      shown: group.patterns.filter(pattern =>
        `${pattern.title} ${pattern.englishTitle} ${pattern.summary} ${pattern.english?.summary ?? ""}`
          .toLocaleLowerCase().includes(normalized)),
    }))
    .filter(group => group.shown.length > 0);
  const total = homeGroups.reduce((sum, group) => sum + group.patterns.length, 0);
  const shownCount = groups.reduce((sum, group) => sum + group.shown.length, 0);
  const hidden = searching ? searchCollapsed : collapsed;
  const open = groups.map(({ id }) => id).filter(id => !hidden.includes(id));
  return (
    <>
      <h1>{text.heading}</h1>
      <p className="lead lead-wide">{text.lead}</p>
      <section className="catalog-group" aria-label={text.heading}>
        <Card className="catalog-tools p-4">
          <div className="grid min-w-0 gap-2">
            <Label htmlFor="catalog-search">{text.search}</Label>
            <Input id="catalog-search" type="search" value={query} onChange={event => {
              setState({ ...state, query: event.currentTarget.value, searchCollapsed: [] });
            }} />
          </div>
          <span className="coverage">{text.count(total)}</span>
        </Card>
        <p className={searching ? "muted" : "sr-only"} role="status">{searching ? text.shown(shownCount) : ""}</p>
        <Accordion type="multiple" className="catalog-accordion grid gap-4" value={open} onValueChange={value => {
          const closed = groups.map(({ id }) => id).filter(id => !value.includes(id));
          if (searching) setState({ ...state, searchCollapsed: closed });
          else setState({ ...state, collapsed: closed });
        }}>
          {groups.map(({ id: groupId, shown }) => (
            <AccordionItem key={groupId} value={groupId} className="overflow-hidden rounded-xl border border-border bg-card">
              <AccordionTrigger headingId={`${groupId}-heading`} className="min-h-12 items-center px-4 py-2 text-lg font-bold">
                {text.groups[groupId]}
              </AccordionTrigger>
              <AccordionContent className="px-4 pb-4 text-base">
                <ul className="catalog" role="list">
                  {shown.map(({ id, title, englishTitle, summary, english }) => (
                    <li className="min-w-0" key={id}>
                      <Card className="grid h-full content-start gap-2 p-4">
                        <h3><a href={patternLink(id)}>{englishView ? englishTitle : title}</a></h3>
                        {!englishView && <p className="english-title" lang="en">{englishTitle}</p>}
                        <p className="muted">{englishView && english ? english.summary : summary}</p>
                      </Card>
                    </li>
                  ))}
                </ul>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>
    </>
  );
}

function Detail({ pattern, language }: { pattern: Pattern; language: Language }) {
  const animation = useAnimationPreference();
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
        {english ? categoryLabel(pattern.category, language) : <><span lang="en">{pattern.englishTitle}</span> · {categoryLabel(pattern.category, language)}</>}
      </p>
      {english && !pattern.english && <p className="lead">{text.legacy}</p>}
      <p className="lead lead-wide" lang={contentLanguage}>{content.summary}</p>
      <section className="detail-section" aria-labelledby="objectives-heading">
        <h2 id="objectives-heading">{text.objectives}</h2>
        <ul lang={contentLanguage}>{content.objectives.map(objective => <li key={objective}>{objective}</li>)}</ul>
      </section>
      <section className="detail-section" aria-labelledby="demo-heading">
        <h2 id="demo-heading">{text.demo}</h2>
        <div className={animation.enabled ? "motion-enabled" : "motion-disabled"} lang={contentLanguage}>
          <DemoLoader pattern={pattern} language={contentLanguage} reducedMotion={!animation.enabled} />
        </div>
        <div className="animation-toggle">
          <Label>
            <Input type="checkbox" checked={animation.enabled} aria-describedby="animation-toggle-help"
              onChange={event => setAnimationEnabled(event.currentTarget.checked)} />
            {text.animationToggle}
          </Label>
          <p id="animation-toggle-help" className="muted" role="status">
            {animation.overridingOs ? text.animationOverriding : ""}
          </p>
        </div>
      </section>
      <AzureArchitecture architecture={content.architecture} heading={text.architecture} language={contentLanguage} />
      <section className="detail-section" aria-labelledby="notes-heading">
        <h2 id="notes-heading">{text.notes}</h2>
        <ul lang={contentLanguage}>{content.notes.map((note, index) => <li key={index}>{note}</li>)}</ul>
        <ul className="references" lang={contentLanguage}>
          {content.references.map(({ label, url }) => <li key={url}><a href={url}>{label}</a></li>)}
        </ul>
      </section>
    </article>
  );
}

export function App() {
  const hash = useSyncExternalStore(subscribe, currentHash);
  const [language, setLanguage] = useState(() =>
    resolveLanguage(navigator.languages.length ? navigator.languages : [navigator.language]));
  const [catalogState, setCatalogState] = useState<CatalogState>({ query: "", collapsed: [], searchCollapsed: [] });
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
        <a className="brand" href={home} lang="en">
          <img src={`${import.meta.env.BASE_URL}app-icon-cloud-flask.svg`} width="24" height="24" alt="" />
          {appName}
        </a>
        <div className="header-controls">
          <LanguagePicker language={language} onChange={setLanguage} />
          <ThemePicker language={language} />
          <a className="icon-control" href="https://github.com/shigeyf/cloud-design-patterns"
            target="_blank" rel="noopener noreferrer" aria-label={text.repositoryLabel} title={text.repositoryLabel}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
            </svg>
          </a>
        </div>
      </header>
      <main ref={main} tabIndex={-1}>
        {onHome ? <Catalog language={language} state={catalogState} setState={setCatalogState} /> : pattern ? <Detail key={pattern.id} pattern={pattern} language={language} /> : (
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
