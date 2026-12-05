import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useId, useState } from "react";
import type { FormEvent } from "react";
import type { Language } from "../app/language";

const ja = {
  title: "実験パラメーター",
  help: "設定を適用すると、再生が止まりステップ0に戻ります。",
  apply: "設定を適用",
  restore: "既定値に戻す",
  error: "入力を確認してください。設定はまだ適用されていません。",
  validation: (min: number, max: number) => `${min}〜${max} の整数を入力してください。`,
  notices: {
    applied: "設定を適用しました。ステップ0から開始できます。",
    restored: "既定値に戻しました。ステップ0から開始できます。",
  },
};

const copy = {
  ja,
  en: {
    title: "Experiment settings",
    help: "Applying settings stops playback and returns to step 0.",
    apply: "Apply settings",
    restore: "Restore defaults",
    error: "Check the inputs. Your settings have not been applied.",
    validation: (min: number, max: number) => `Enter a whole number between ${min} and ${max}.`,
    notices: {
      applied: "Settings applied. You can start again from step 0.",
      restored: "Defaults restored. You can start again from step 0.",
    },
  },
} satisfies Record<Language, typeof ja>;

export type NumberField<Key extends string> = {
  key: Key;
  label: string;
  min: number;
  max: number;
};

export function SettingsForm<Key extends string>({
  fields, applied, defaults, onApply, language = "ja",
}: {
  fields: readonly NumberField<Key>[];
  applied: Readonly<Record<Key, number>>;
  defaults: Readonly<Record<Key, number>>;
  onApply(values: Record<Key, number>): void;
  language?: Language;
}) {
  const id = useId();
  const [draft, setDraft] = useState<Partial<Record<Key, string>>>({});
  const [errors, setErrors] = useState<Partial<Record<Key, boolean>>>({});
  const [notice, setNotice] = useState<keyof typeof copy.ja.notices | null>(null);
  const text = copy[language];

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values: Record<Key, number> = { ...applied };
    const validation: Partial<Record<Key, boolean>> = {};
    for (const { key, min, max } of fields) {
      const raw = draft[key] ?? String(applied[key]);
      const value = Number(raw);
      if (raw.trim() === "" || !Number.isInteger(value) || value < min || value > max) {
        validation[key] = true;
      } else {
        values[key] = value;
      }
    }
    setErrors(validation);
    if (Object.keys(validation).length > 0) {
      setNotice(null);
      return;
    }
    setDraft({});
    onApply(values);
    setNotice("applied");
  }

  return (
    <Card as="form" className="settings panel" onSubmit={apply} noValidate aria-label={text.title}>
      <h3>{text.title}</h3>
      <p className="muted" id={`${id}-help`}>{text.help}</p>
      <div className="field-grid experiment-fields" aria-describedby={`${id}-help`}>
        {fields.map(({ key, label, min, max }) => (
          <div className="field" key={key}>
            <Label htmlFor={`${id}-${key}`}>{label}</Label>
            <div className="grid min-w-0 content-start gap-1">
              <Input id={`${id}-${key}`} type="number" inputMode="numeric" min={min} max={max} step="1" required
                value={draft[key] ?? applied[key]}
                aria-invalid={Boolean(errors[key])}
                aria-describedby={errors[key] ? `${id}-${key}-error` : undefined}
                onChange={event => {
                  const { value } = event.currentTarget;
                  setDraft(current => ({ ...current, [key]: value }));
                  setErrors(current => ({ ...current, [key]: undefined }));
                  setNotice(null);
                }} />
              {errors[key] && <span className="error" id={`${id}-${key}-error`}>{text.validation(min, max)}</span>}
            </div>
          </div>
        ))}
      </div>
      <div className="button-row">
        <Button type="submit">{text.apply}</Button>
        <Button variant="outline" type="button" onClick={() => {
          setDraft({});
          setErrors({});
          onApply({ ...defaults });
          setNotice("restored");
        }}>{text.restore}</Button>
      </div>
      {Object.values(errors).some(Boolean) && <p className="error" role="alert">{text.error}</p>}
      <span className="sr-only" role="status">{notice && text.notices[notice]}</span>
    </Card>
  );
}
