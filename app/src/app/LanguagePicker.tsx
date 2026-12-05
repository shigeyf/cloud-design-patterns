import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Check, ChevronDown, Globe } from "lucide-react";
import { appText, type Language } from "./language";

const languages = { ja: "日本語", en: "English" } satisfies Record<Language, string>;

export function LanguagePicker({ language, onChange }: {
  language: Language;
  onChange: (language: Language) => void;
}) {
  const label = appText[language].languageLabel;
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger className="icon-control language-picker" aria-label={label} title={label}>
        <Globe size={20} strokeWidth={1.7} aria-hidden="true" />
        <ChevronDown size={12} aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={8} collisionPadding={8}
          className="z-50 grid min-w-40 gap-1 rounded-lg border border-border bg-card p-1.5 text-card-foreground shadow-md">
          <DropdownMenu.RadioGroup value={language} onValueChange={value => {
            if (value === "ja" || value === "en") onChange(value);
          }} className="grid gap-1">
            {Object.entries(languages).map(([code, name]) => (
              <DropdownMenu.RadioItem key={code} value={code} lang={code} textValue={name}
                className="grid min-h-10 cursor-pointer grid-cols-[1fr_1rem] items-center gap-3 rounded-md px-3 py-2 text-sm leading-5 outline-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground">
                <span>{name}</span>
                <DropdownMenu.ItemIndicator className="text-primary" aria-hidden="true">
                  <Check size={16} />
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
