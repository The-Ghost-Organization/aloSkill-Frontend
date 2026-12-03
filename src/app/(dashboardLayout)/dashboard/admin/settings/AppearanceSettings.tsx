"use client";

import { useRouter } from "next/navigation";
import { type CSSProperties, useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { apiClient } from "@/lib/api/client";
import {
  APPEARANCE_STYLE_ID,
  appearanceToCss,
  BASE_FONT_SIZE,
  BODY_FONT_KEYS,
  type ColorField,
  COLOR_TOKENS,
  DEFAULT_APPEARANCE,
  FONT_OPTIONS,
  type FontKey,
  fontStack,
  HEADING_FONT_KEYS,
  isHexColor,
  sanitizeAppearance,
  type SiteAppearance,
} from "@/lib/appearance/appearance";
import { saveSiteAppearance } from "./appearance.action";

const COLOR_FIELDS: { key: ColorField; label: string; hint: string }[] = [
  { key: "primaryColor", label: "Primary", hint: "Buttons, links, highlights" },
  { key: "primaryLight", label: "Primary light", hint: "Hover and soft accents" },
  { key: "primaryDark", label: "Primary dark", hint: "Pressed states, strong accents" },
  { key: "navyColor", label: "Navy", hint: "Dark sections and cards" },
  { key: "navyDeep", label: "Navy deep", hint: "Darkest backgrounds, text on light" },
];

const fieldLabel = "font-mono text-[11px] uppercase tracking-widest text-slate-500 mb-1.5";
const inputBase =
  "w-full bg-slate-950 border rounded-lg py-2.5 px-3.5 text-[13.5px] text-slate-100 outline-none transition-all focus:border-orange-500 focus:ring-3 focus:ring-orange-500/10 disabled:opacity-60";

type Status = { tone: "info" | "success" | "error"; text: string } | null;

function FontSelect({
  id,
  label,
  value,
  keys,
  onChange,
  disabled,
}: {
  id: string;
  label: string;
  value: FontKey;
  keys: readonly FontKey[];
  onChange: (key: FontKey) => void;
  disabled: boolean;
}) {
  return (
    <div className='mb-4'>
      <label htmlFor={id} className={`block ${fieldLabel}`}>
        {label}
      </label>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={e => onChange(e.target.value as FontKey)}
        className={`${inputBase} border-slate-800 cursor-pointer`}
      >
        {keys.map(key => (
          <option key={key} value={key} className='bg-slate-900'>
            {FONT_OPTIONS[key].label}
            {FONT_OPTIONS[key].bangla ? " (Bangla)" : ""}
            {FONT_OPTIONS[key].category === "serif" ? " (Serif)" : ""}
          </option>
        ))}
      </select>
      <p
        className='mt-2 truncate text-lg text-slate-300'
        style={{ fontFamily: fontStack(value) }}
        aria-hidden='true'
      >
        The quick brown fox · আলো স্কিল
      </p>
    </div>
  );
}

export default function AppearanceSettings() {
  const router = useRouter();
  const [saved, setSaved] = useState<SiteAppearance | null>(null);
  const [form, setForm] = useState<SiteAppearance>(DEFAULT_APPEARANCE);
  // Text the admin is typing into each hex box; only valid values reach `form`.
  const [hexDraft, setHexDraft] = useState<Partial<Record<ColorField, string>>>({});
  const [status, setStatus] = useState<Status>(null);
  const [loading, setLoading] = useState(true);
  const [isSaving, startSaving] = useTransition();

  const load = useCallback(async () => {
    setLoading(true);
    const response = await apiClient.get<SiteAppearance>("/appearance");
    const current = response.success ? sanitizeAppearance(response.data) : DEFAULT_APPEARANCE;
    setSaved(current);
    setForm(current);
    setHexDraft({});
    setStatus(
      response.success
        ? null
        : { tone: "error", text: response.message ?? "Could not load the current appearance. Showing defaults." }
    );
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const dirty = useMemo(
    () => saved !== null && JSON.stringify(saved) !== JSON.stringify(form),
    [saved, form]
  );
  const hasInvalidHex = Object.values(hexDraft).some(v => v !== undefined && !isHexColor(v));
  const isDefault = JSON.stringify(form) === JSON.stringify(DEFAULT_APPEARANCE);
  const disabled = loading || isSaving;

  const update = <K extends keyof SiteAppearance>(key: K, value: SiteAppearance[K]) => {
    setForm(prev => ({ ...prev, [key]: value }));
    setStatus(null);
  };

  const setColor = (key: ColorField, value: string) => {
    setHexDraft(prev => ({ ...prev, [key]: value }));
    if (isHexColor(value)) update(key, value.toLowerCase());
  };

  const resetToDefaults = () => {
    setForm(DEFAULT_APPEARANCE);
    setHexDraft({});
    setStatus({ tone: "info", text: "Defaults loaded. Save to apply them to the site." });
  };

  const discard = () => {
    if (saved) setForm(saved);
    setHexDraft({});
    setStatus(null);
  };

  const save = () => {
    if (hasInvalidHex) {
      setStatus({ tone: "error", text: "Fix the highlighted colors. Use the #RRGGBB format." });
      return;
    }
    startSaving(async () => {
      const result = await saveSiteAppearance(form);
      if (!result.success) {
        setStatus({ tone: "error", text: result.message });
        return;
      }
      setSaved(result.data);
      setForm(result.data);
      setHexDraft({});
      // Apply right away in this tab; other visitors get it from the layout.
      const styleTag = document.getElementById(APPEARANCE_STYLE_ID);
      if (styleTag) styleTag.textContent = appearanceToCss(result.data);
      setStatus({ tone: "success", text: result.message });
      router.refresh();
    });
  };

  // Scoped preview: the same variables the layout sets on :root, applied to
  // the preview card only, so Tailwind tokens inside it show the draft theme.
  const previewStyle = useMemo(() => {
    const vars: Record<string, string> = {
      "--site-font-body": fontStack(form.bodyFont),
      "--site-font-heading": fontStack(form.headingFont),
      fontSize: `${form.baseFontSize}px`,
    };
    for (const field of Object.keys(COLOR_TOKENS) as ColorField[]) vars[COLOR_TOKENS[field]] = form[field];
    return vars as CSSProperties;
  }, [form]);

  const statusClass =
    status?.tone === "success"
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
      : status?.tone === "error"
        ? "border-red-500/30 bg-red-500/10 text-red-300"
        : "border-slate-700 bg-slate-950 text-slate-300";

  return (
    <section
      aria-labelledby='appearance-heading'
      className='mb-5 bg-slate-900 border border-slate-800 rounded-2xl p-6 relative overflow-hidden before:absolute before:inset-0 before:bg-linear-to-br before:from-white/5 before:to-transparent before:pointer-events-none'
    >
      <div className='relative flex flex-wrap items-start justify-between gap-3 mb-5'>
        <div>
          <h2 id='appearance-heading' className='font-sans font-bold text-[15px] text-slate-100'>
            🎨 Appearance &amp; Typography
          </h2>
          <p className='mt-1 text-xs text-slate-500'>
            Fonts and brand colors used across the whole site, including this dashboard.
          </p>
        </div>
        {dirty && (
          <span className='rounded-full border border-orange-500/30 bg-orange-500/10 px-2.5 py-1 text-[11px] font-semibold text-orange-300'>
            Unsaved changes
          </span>
        )}
      </div>

      {status && (
        <p role='status' className={`relative mb-5 rounded-lg border px-3.5 py-2.5 text-sm ${statusClass}`}>
          {status.text}
        </p>
      )}

      <div className='relative grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1fr_1.1fr]'>
        {/* Typography */}
        <fieldset disabled={disabled} className='min-w-0'>
          <legend className='mb-4 text-sm font-semibold text-slate-200'>Typography</legend>
          <FontSelect
            id='appearance-body-font'
            label='Body font'
            value={form.bodyFont}
            keys={BODY_FONT_KEYS}
            onChange={key => update("bodyFont", key as SiteAppearance["bodyFont"])}
            disabled={disabled}
          />
          <FontSelect
            id='appearance-heading-font'
            label='Heading font'
            value={form.headingFont}
            keys={HEADING_FONT_KEYS}
            onChange={key => update("headingFont", key as SiteAppearance["headingFont"])}
            disabled={disabled}
          />
          <label htmlFor='appearance-font-size' className={`block ${fieldLabel}`}>
            Base text size: {form.baseFontSize}px
          </label>
          <input
            id='appearance-font-size'
            type='range'
            min={BASE_FONT_SIZE.min}
            max={BASE_FONT_SIZE.max}
            step={1}
            value={form.baseFontSize}
            onChange={e => update("baseFontSize", Number(e.target.value))}
            className='w-full accent-orange-500'
          />
          <div className='mt-1 flex justify-between text-[11px] text-slate-500'>
            <span>{BASE_FONT_SIZE.min}px</span>
            <span>Default 16px</span>
            <span>{BASE_FONT_SIZE.max}px</span>
          </div>
          <p className='mt-3 text-xs text-slate-500'>
            Bangla text always falls back to Hind Siliguri when the chosen font has no Bangla letters.
          </p>
        </fieldset>

        {/* Colors */}
        <fieldset disabled={disabled} className='min-w-0'>
          <legend className='mb-4 text-sm font-semibold text-slate-200'>Brand colors</legend>
          {COLOR_FIELDS.map(({ key, label, hint }) => {
            const draft = hexDraft[key] ?? form[key];
            const invalid = !isHexColor(draft);
            return (
              <div key={key} className='mb-3.5'>
                <label htmlFor={`appearance-${key}`} className={`block ${fieldLabel}`}>
                  {label}
                </label>
                <div className='flex items-center gap-2'>
                  <input
                    type='color'
                    aria-label={`${label} color picker`}
                    value={form[key]}
                    onChange={e => setColor(key, e.target.value)}
                    className='h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-slate-800 bg-slate-950 p-1'
                  />
                  <input
                    id={`appearance-${key}`}
                    type='text'
                    inputMode='text'
                    spellCheck={false}
                    maxLength={7}
                    value={draft}
                    onChange={e => setColor(key, e.target.value.trim())}
                    aria-invalid={invalid}
                    aria-describedby={`appearance-${key}-hint`}
                    className={`${inputBase} font-mono ${invalid ? "border-red-500" : "border-slate-800"}`}
                  />
                </div>
                <p id={`appearance-${key}-hint`} className={`mt-1 text-[11px] ${invalid ? "text-red-400" : "text-slate-500"}`}>
                  {invalid ? "Use the #RRGGBB format, for example #da7c36." : hint}
                </p>
              </div>
            );
          })}
        </fieldset>

        {/* Live preview */}
        <div className='min-w-0'>
          <div className='mb-4 text-sm font-semibold text-slate-200'>Live preview</div>
          <div
            style={previewStyle}
            className='overflow-hidden rounded-xl border border-slate-800 bg-white font-sans text-navy-deep'
          >
            <div className='bg-navy-deep px-[1.25em] py-[0.9em] text-[0.85em] text-white'>
              <span className='font-heading font-bold text-orange-light'>আলো স্কিল</span>
              <span className='ml-3 opacity-70'>Courses · Books · Shop</span>
            </div>
            <div className='p-[1.25em]'>
              <h3 className='font-heading text-[1.6em] font-bold leading-tight text-navy'>
                Learn new skills today
              </h3>
              <p className='mt-[0.5em] text-[1em] leading-relaxed text-slate-600'>
                Master in-demand skills in Bangla. দক্ষতা শিখুন, নিজের ভবিষ্যৎ গড়ুন।
              </p>
              <div className='mt-[1em] flex flex-wrap gap-[0.5em]'>
                <span className='rounded-lg bg-orange px-[1em] py-[0.5em] text-[0.875em] font-semibold text-white'>
                  Enroll now
                </span>
                <span className='rounded-lg border border-orange-dark px-[1em] py-[0.5em] text-[0.875em] font-semibold text-orange-dark'>
                  Browse books
                </span>
              </div>
            </div>
          </div>
          <p className='mt-2 text-[11px] text-slate-500'>
            Colors apply wherever the site uses the brand tokens (orange and navy). Pages that use fixed
            Tailwind palette colors keep those.
          </p>
        </div>
      </div>

      <div className='relative mt-6 flex flex-wrap gap-3 border-t border-slate-800 pt-5'>
        <button
          type='button'
          onClick={save}
          disabled={disabled || !dirty || hasInvalidHex}
          className='inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-lg bg-linear-to-br from-orange-500 to-orange-700 text-white font-sans font-semibold text-[13px] shadow-lg shadow-orange-500/25 transition-all enabled:hover:shadow-orange-500/40 enabled:hover:-translate-y-px enabled:cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'
        >
          {isSaving ? "Saving…" : "Save appearance"}
        </button>
        <button
          type='button'
          onClick={discard}
          disabled={disabled || !dirty}
          className='px-4 py-2.5 rounded-lg border border-slate-800 text-[13px] font-semibold text-slate-300 transition-colors enabled:hover:bg-slate-950 enabled:cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'
        >
          Discard changes
        </button>
        <button
          type='button'
          onClick={resetToDefaults}
          disabled={disabled || isDefault}
          className='ml-auto px-4 py-2.5 rounded-lg border border-slate-800 text-[13px] font-semibold text-slate-400 transition-colors enabled:hover:bg-slate-950 enabled:hover:text-slate-200 enabled:cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'
        >
          Reset to defaults
        </button>
      </div>
    </section>
  );
}
