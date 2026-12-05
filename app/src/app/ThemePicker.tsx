import { useLayoutEffect, useState } from "react";
import { appText, type Language } from "./language";

const themeKey = "cloud-pattern-lab-theme";
type Theme = "system" | "light" | "dark";
const nextTheme: Record<Theme, Theme> = { system: "light", light: "dark", dark: "system" };

function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem(themeKey);
    if (saved === "light" || saved === "dark") return saved;
  } catch (error) {
    if (!(error instanceof DOMException) || error.name !== "SecurityError") throw error;
    console.warn("保存した表示モードを読み込めませんでした。", error);
  }
  return "system";
}

export function ThemePicker({ language }: { language: Language }) {
  const [theme, setTheme] = useState(initialTheme);
  const text = appText[language];
  const next = nextTheme[theme];
  const label = text.themeToggle(text.themes[theme], text.themes[next]);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  function choose(value: Theme) {
    setTheme(value);
    try {
      localStorage.setItem(themeKey, value);
    } catch (error) {
      if (!(error instanceof DOMException) || !["SecurityError", "QuotaExceededError"].includes(error.name)) throw error;
      console.warn("表示モードを保存できませんでした。", error);
    }
  }

  return (
    <button className="icon-control theme-picker" type="button" aria-label={label} title={label}
      onClick={() => choose(next)}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {theme === "system" ? (
          <>
            <rect x="3" y="4" width="18" height="13" rx="2" />
            <path d="M12 17v4m-4 0h8" />
          </>
        ) : theme === "light" ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2" />
          </>
        ) : (
          <path d="M21 13a9 9 0 1 1-10-10 8 8 0 0 0 10 10Z" />
        )}
      </svg>
    </button>
  );
}
