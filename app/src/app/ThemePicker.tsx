import { useLayoutEffect, useState } from "react";
import { appText, type Language } from "./language";

const themeKey = "cloud-pattern-lab-theme";
const themes = ["system", "light", "dark"] as const;
type Theme = typeof themes[number];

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
    <fieldset className="theme-picker">
      <legend>{text.themeLabel}</legend>
      <div className="button-row">
        {themes.map(value => (
          <label key={value}>
            <input className="sr-only" type="radio" name="theme" value={value}
              checked={theme === value} onChange={() => choose(value)} />
            <span>{text.themes[value]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
