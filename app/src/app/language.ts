export type Language = "ja" | "en";

export function resolveLanguage(preferences: readonly string[]): Language {
  for (const preference of preferences) {
    const primary = preference.split("-", 1)[0].toLowerCase();
    if (primary === "ja" || primary === "en") return primary;
  }
  return "ja";
}

export const appName = "Cloud Design Patterns Lab";

export const appText = {
  ja: {
    heading: "クラウドデザインパターン",
    lead: "リクエストの流れを動かしながら、パターンが解く課題と Azure での構成を学べます。",
    groups: {
      resilience: "レジリエンス",
      messaging: "メッセージングと非同期処理",
      data: "データと整合性",
      gateway: "ゲートウェイ・統合・移行",
      reliability: "信頼性と配置",
      configuration: "構成とアクセス制御",
    },
    search: "パターンを検索",
    count: (count: number) => `全 ${count} 件`,
    shown: (count: number) => `${count} 件を表示`,
    back: "パターン一覧",
    objectives: "このデモで学ぶこと",
    demo: "操作デモ",
    demoLoading: "デモを読み込んでいます…",
    demoError: "デモを読み込めませんでした。接続を確認して再試行してください。",
    demoRetry: "再試行",
    animationToggle: "アニメーションを有効にする",
    animationOverriding: "端末の「動きを減らす」設定にかかわらず、このアプリではアニメーションが有効です。ここでオフにしても端末の設定は変わりません。",
    architecture: "Azure での構成例",
    notes: "設計上の注意と参考資料",
    legacy: "このパターンのデモと解説は現在、日本語のみです。",
    notFound: "パターンが見つかりません",
    choose: "一覧から学習するパターンを選んでください。",
    languageLabel: "言語",
    repositoryLabel: "GitHub リポジトリを開く（新しいタブ）",
    themeToggle: (current: string, next: string) => `表示モード：${current}。${next}に切り替え`,
    themes: { system: "端末設定", light: "ライト", dark: "ダーク" },
  },
  en: {
    heading: "Cloud design patterns",
    lead: "Follow requests through an interactive demo to learn what each pattern solves and how it can be implemented on Azure.",
    groups: {
      resilience: "Resilience",
      messaging: "Messaging & Asynchronous Processing",
      data: "Data & Consistency",
      gateway: "Gateway, Integration & Migration",
      reliability: "Reliability & Placement",
      configuration: "Configuration & Access Control",
    },
    search: "Search patterns",
    count: (count: number) => `${count} patterns`,
    shown: (count: number) => `Showing ${count}`,
    back: "Pattern catalog",
    objectives: "What you’ll learn",
    demo: "Interactive demo",
    demoLoading: "Loading the demo…",
    demoError: "The demo could not be loaded. Check your connection and try again.",
    demoRetry: "Retry",
    animationToggle: "Enable animations",
    animationOverriding: "Animations are on in this app even when your device is set to reduce motion. Turning them off here does not change your device setting.",
    architecture: "Example Azure architecture",
    notes: "Design considerations and references",
    legacy: "This pattern’s demo and explanation are currently available in Japanese only.",
    notFound: "Pattern not found",
    choose: "Choose a pattern from the catalog to get started.",
    languageLabel: "Language",
    repositoryLabel: "Open the GitHub repository (new tab)",
    themeToggle: (current: string, next: string) => `Theme: ${current}. Switch to ${next}`,
    themes: { system: "System", light: "Light", dark: "Dark" },
  },
} satisfies Record<Language, AppText>;

type AppText = {
  [key in "heading" | "lead" | "search" | "back" | "objectives" |
    "demo" | "demoLoading" | "demoError" | "demoRetry" | "animationToggle" | "animationOverriding" | "architecture" | "notes" | "legacy" | "notFound" | "choose" | "languageLabel" | "repositoryLabel"]: string;
} & {
  count: (count: number) => string;
  shown: (count: number) => string;
  themeToggle: (current: string, next: string) => string;
  themes: Record<"system" | "light" | "dark", string>;
  groups: Record<"resilience" | "messaging" | "data" | "gateway" | "reliability" | "configuration", string>;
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
