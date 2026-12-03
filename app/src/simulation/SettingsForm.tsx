import { useId, useState } from "react";
import type { FormEvent } from "react";

export type NumberField<Key extends string> = {
  key: Key;
  label: string;
  min: number;
  max: number;
};

export function SettingsForm<Key extends string>({
  fields, applied, defaults, onApply,
}: {
  fields: readonly NumberField<Key>[];
  applied: Readonly<Record<Key, number>>;
  defaults: Readonly<Record<Key, number>>;
  onApply(values: Record<Key, number>): void;
}) {
  const id = useId();
  const [draft, setDraft] = useState<Partial<Record<Key, string>>>({});
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({});
  const [notice, setNotice] = useState("");

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values: Record<Key, number> = { ...applied };
    const validation: Partial<Record<Key, string>> = {};
    for (const { key, min, max } of fields) {
      const raw = draft[key] ?? String(applied[key]);
      const value = Number(raw);
      if (raw.trim() === "" || !Number.isInteger(value) || value < min || value > max) {
        validation[key] = `${min}〜${max} の整数を入力してください。`;
      } else {
        values[key] = value;
      }
    }
    setErrors(validation);
    if (Object.keys(validation).length > 0) {
      setNotice("");
      return;
    }
    setDraft({});
    onApply(values);
    setNotice("設定を適用しました。ステップ0から開始できます。");
  }

  return (
    <form className="settings panel" onSubmit={apply} noValidate aria-label="実験パラメーター">
      <h3>実験パラメーター</h3>
      <p className="muted" id={`${id}-help`}>設定を適用すると、再生が止まりステップ0に戻ります。</p>
      <div className="field-grid" aria-describedby={`${id}-help`}>
        {fields.map(({ key, label, min, max }) => (
          <div className="field" key={key}>
            <label htmlFor={`${id}-${key}`}>{label}</label>
            <input id={`${id}-${key}`} type="number" inputMode="numeric" min={min} max={max} step="1" required
              value={draft[key] ?? applied[key]}
              aria-invalid={Boolean(errors[key])}
              aria-describedby={errors[key] ? `${id}-${key}-error` : undefined}
              onChange={event => {
                const { value } = event.currentTarget;
                setDraft(current => ({ ...current, [key]: value }));
                setErrors(current => ({ ...current, [key]: undefined }));
                setNotice("");
              }} />
            {errors[key] && <span className="error" id={`${id}-${key}-error`}>{errors[key]}</span>}
          </div>
        ))}
      </div>
      <div className="button-row">
        <button type="submit">設定を適用</button>
        <button type="button" onClick={() => {
          setDraft({});
          setErrors({});
          onApply({ ...defaults });
          setNotice("既定値に戻しました。ステップ0から開始できます。");
        }}>既定値に戻す</button>
      </div>
      {Object.values(errors).some(Boolean) && <p className="error" role="alert">入力を確認してください。設定はまだ適用されていません。</p>}
      <span className="sr-only" role="status">{notice}</span>
    </form>
  );
}
