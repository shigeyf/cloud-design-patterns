import type { Pattern } from "../app/pattern";
import type { CatalogEntry } from "./catalog-entries";

function learnUrl(id: string) {
  if (id === "rate-limiting") return "https://learn.microsoft.com/en-us/azure/architecture/patterns/rate-limiting-pattern";
  if (id === "geode") return "https://learn.microsoft.com/en-us/azure/architecture/patterns/geodes";
  if (id === "deployment-stamps") return "https://learn.microsoft.com/en-us/azure/architecture/patterns/deployment-stamp";
  return `https://learn.microsoft.com/en-us/azure/architecture/${id === "transactional-outbox"
    ? "databases/guide/transactional-out-box-cosmos"
    : `patterns/${id}`}`;
}

export function createCatalogPattern(entry: CatalogEntry, Demo: Pattern["Demo"]): Pattern {
  Demo.displayName = `${entry.englishTitle}Demo`;
  return {
    id: entry.id,
    title: entry.title,
    englishTitle: entry.englishTitle,
    category: entry.category,
    wave: entry.wave,
    model: "switchable",
    summary: entry.summary,
    objectives: [
      entry.without,
      entry.withPattern,
      "負荷・変更の強さを変え、制約と効果の両方を比較する。",
    ],
    Demo,
    architecture: {
      description: `${entry.title}を Azure サービスに当てはめた学習用の構成例です。`,
      nodes: entry.services.map((name, index) => ({
        name,
        role: entry.roles[index],
        via: index === 0 ? undefined : ["要求・イベントを渡す", "状態・結果を渡す"][Math.min(index - 1, 1)],
      })),
      response: "矢印の左から右へ、要求・イベント・状態が渡されます。実装によってはサービスや責務の境界が変わります。",
    },
    notes: [
      entry.note,
      "操作デモは相対値による比較です。Azure での実測値や料金を示すものではありません。",
    ],
    references: [{ label: `Microsoft Learn: ${entry.englishTitle}`, url: learnUrl(entry.id) }],
  };
}
