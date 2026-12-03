export type Language = "ja" | "en";

export const appName = "Cloud Design Patterns Lab";

export const appText = {
  ja: {
    heading: "クラウドデザインパターン",
    lead: "リクエストの流れを動かしながら、パターンが解く課題と Azure での構成を学べます。",
    search: "パターンを検索",
    category: "分野",
    all: "すべて",
    count: (count: number) => `${count} パターンを収録`,
    shown: (count: number) => `${count} 件を表示`,
    back: "パターン一覧",
    objectives: "このデモで学ぶこと",
    demo: "操作デモ",
    motion: "リクエストの動きを表示",
    architecture: "Azure での構成例",
    notes: "設計上の注意と参考資料",
    legacy: "このパターンのデモと解説は現在、日本語のみです。",
    notFound: "パターンが見つかりません",
    choose: "一覧から学習するパターンを選んでください。",
    themeLabel: "表示モード",
    themes: { system: "端末設定", light: "ライト", dark: "ダーク" },
  },
  en: {
    heading: "Cloud design patterns",
    lead: "Follow requests through an interactive demo to learn what each pattern solves and how it can be implemented on Azure.",
    search: "Search patterns",
    category: "Category",
    all: "All",
    count: (count: number) => `Patterns: ${count}`,
    shown: (count: number) => `Showing ${count}`,
    back: "Pattern catalog",
    objectives: "What you’ll learn",
    demo: "Interactive demo",
    motion: "Animate requests",
    architecture: "Example Azure architecture",
    notes: "Design considerations and references",
    legacy: "This pattern’s demo and explanation are currently available in Japanese only.",
    notFound: "Pattern not found",
    choose: "Choose a pattern from the catalog to get started.",
    themeLabel: "Theme",
    themes: { system: "System", light: "Light", dark: "Dark" },
  },
} satisfies Record<Language, AppText>;

type AppText = {
  [key in "heading" | "lead" | "search" | "category" | "all" | "back" | "objectives" |
    "demo" | "motion" | "architecture" | "notes" | "legacy" | "notFound" | "choose" | "themeLabel"]: string;
} & {
  count: (count: number) => string;
  shown: (count: number) => string;
  themes: Record<"system" | "light" | "dark", string>;
};

const japaneseCategories = new Map([
  ["Load & Messaging", "負荷とメッセージング"],
  ["Asynchronous Processing", "非同期処理"],
  ["API & Integration", "API と統合"],
  ["Data & Consistency", "データと整合性"],
  ["Reliability & Placement", "信頼性と配置"],
  ["Configuration & Access", "構成とアクセス"],
  ["Reliability", "信頼性"],
  ["Messaging / Throughput", "メッセージングとスループット"],
]);

export function categoryLabel(category: string, language: Language) {
  return language === "ja" ? japaneseCategories.get(category) ?? category : category;
}
