"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { DEFAULT_SITE_SETTINGS, type SiteSettings } from "@/lib/site-settings/siteSettings";
import { loadSiteSettings, saveSiteSettings } from "./site-settings.action";

type TextField = Exclude<keyof SiteSettings, "maintenanceMode" | "registrationOpen">;
type FieldSpec = {
  key: TextField;
  label: string;
  type?: "text" | "email" | "url" | "tel";
  max: number;
  placeholder?: string;
  hint?: string;
  multiline?: boolean;
};

const PLATFORM_FIELDS: FieldSpec[] = [
  { key: "platformName", label: "Platform name", max: 60, placeholder: "Aloskill" },
  { key: "contactEmail", label: "Contact email", type: "email", max: 254, placeholder: "support@aloskill.com" },
  { key: "supportPhone", label: "Support phone", type: "tel", max: 24, placeholder: "+880 1XXX-XXXXXX" },
  { key: "logo", label: "Logo URL", type: "url", max: 2048, placeholder: "https://…", hint: "Full https:// link to the image." },
  { key: "favicon", label: "Favicon URL", type: "url", max: 2048, placeholder: "https://…/favicon.png" },
];

const SEO_FIELDS: FieldSpec[] = [
  { key: "seoTitle", label: "Site title", max: 70, placeholder: "আলো স্কিল - Start Learning Today", hint: "Shown in search results and browser tabs. Up to 70 characters." },
  { key: "seoDescription", label: "Meta description", max: 160, multiline: true, placeholder: "Master in-demand skills…", hint: "Up to 160 characters." },
  { key: "ogImage", label: "Share image URL", type: "url", max: 2048, placeholder: "https://…/og-image.jpg", hint: "1200 × 630 px image used when the site is shared on social media." },
];

const WHATSAPP_FIELDS: FieldSpec[] = [
  { key: "whatsappNumber", label: "WhatsApp number", type: "tel", max: 24, placeholder: "8801712345678", hint: "With country code, digits only. Leave empty to hide the button." },
  { key: "whatsappMessage", label: "Pre-filled message", max: 300, multiline: true, placeholder: "Assalamu Alaikum, I need help with AloSkill." },
];

const cardClass =
  "bg-slate-900 border border-slate-800 rounded-2xl p-6 relative overflow-hidden before:absolute before:inset-0 before:bg-linear-to-br before:from-white/5 before:to-transparent before:pointer-events-none";
const fieldLabel = "font-mono text-[11px] uppercase tracking-widest text-slate-500 mb-1.5";
const inputClass =
  "w-full bg-slate-950 border border-slate-800 rounded-lg py-2.5 px-3.5 text-[13.5px] text-slate-100 outline-none transition-all focus:border-orange-500 focus:ring-3 focus:ring-orange-500/10 disabled:opacity-60";

type Status = { tone: "success" | "error"; text: string } | null;

function Switch({
  id,
  checked,
  onChange,
  disabled,
  label,
}: {
  id: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled: boolean;
  label: string;
}) {
  return (
    <button
      id={id}
      type='button'
      role='switch'
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200 disabled:opacity-60 ${
        checked ? "bg-orange-500" : "bg-slate-700"
      }`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all duration-200 ${
          checked ? "left-5.5" : "left-0.5"
        }`}
      />
    </button>
  );
}

export default function SiteSettingsForm() {
  const router = useRouter();
  const [saved, setSaved] = useState<SiteSettings | null>(null);
  const [form, setForm] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [status, setStatus] = useState<Status>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let active = true;
    void loadSiteSettings().then(result => {
      if (!active) return;
      if (result.success) {
        setSaved(result.data);
        setForm(result.data);
      } else {
        setStatus({ tone: "error", text: result.message });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const changes = useMemo(() => {
    if (!saved) return {};
    const diff: Partial<Record<keyof SiteSettings, unknown>> = {};
    for (const key of Object.keys(form) as (keyof SiteSettings)[]) {
      const next = typeof form[key] === "string" ? (form[key] as string).trim() || null : form[key];
      if (next !== saved[key]) diff[key] = next ?? "";
    }
    return diff as Partial<SiteSettings>;
  }, [form, saved]);
  const dirty = Object.keys(changes).length > 0;
  const loading = saved === null && status === null;
  const disabled = loading || pending || saved === null;

  const setText = (key: TextField, value: string) => setForm(prev => ({ ...prev, [key]: value }));

  const save = () => {
    if (!dirty) return;
    if (changes.maintenanceMode === true && !window.confirm("Turn on maintenance mode? Students and instructors will be locked out until you turn it off.")) {
      return;
    }
    setStatus(null);
    startTransition(async () => {
      const result = await saveSiteSettings(changes);
      if (!result.success) {
        setStatus({ tone: "error", text: result.message });
        return;
      }
      setSaved(result.data);
      setForm(result.data);
      setStatus({ tone: "success", text: result.message });
      router.refresh();
    });
  };

  const renderField = (field: FieldSpec) => {
    const value = form[field.key] ?? "";
    const id = `site-${field.key}`;
    const common = {
      id,
      value,
      maxLength: field.max,
      placeholder: field.placeholder,
      disabled,
      "aria-describedby": field.hint ? `${id}-hint` : undefined,
      className: inputClass,
    };
    return (
      <div key={field.key} className='mb-3.5'>
        <div className='flex items-baseline justify-between'>
          <label htmlFor={id} className={`block ${fieldLabel}`}>
            {field.label}
          </label>
          {field.max <= 160 && (
            <span className='text-[11px] text-slate-600'>
              {value.length}/{field.max}
            </span>
          )}
        </div>
        {field.multiline ? (
          <textarea {...common} rows={3} onChange={e => setText(field.key, e.target.value)} />
        ) : (
          <input {...common} type={field.type ?? "text"} onChange={e => setText(field.key, e.target.value)} />
        )}
        {field.hint && (
          <p id={`${id}-hint`} className='mt-1 text-[11px] text-slate-500'>
            {field.hint}
          </p>
        )}
      </div>
    );
  };

  return (
    <section aria-labelledby='site-settings-heading' className='mb-5'>
      <div className='mb-4 flex flex-wrap items-center justify-between gap-3'>
        <div>
          <h2 id='site-settings-heading' className='font-sans font-bold text-[15px] text-slate-100'>
            ⚙️ Site settings
          </h2>
          <p className='mt-1 text-xs text-slate-500'>
            Site status, contact details, search engine text and the WhatsApp button.
          </p>
        </div>
        <div className='flex items-center gap-3'>
          {dirty && (
            <span className='rounded-full border border-orange-500/30 bg-orange-500/10 px-2.5 py-1 text-[11px] font-semibold text-orange-300'>
              Unsaved changes
            </span>
          )}
          <button
            type='button'
            onClick={save}
            disabled={!dirty || disabled}
            className='inline-flex items-center justify-center gap-1.5 rounded-lg bg-linear-to-br from-orange-500 to-orange-700 px-4 py-2.5 font-sans text-sm font-semibold text-white shadow-lg shadow-orange-500/25 transition-all hover:-translate-y-px hover:shadow-orange-500/40 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0'
          >
            {pending ? "Saving…" : "Save settings"}
          </button>
        </div>
      </div>

      {status && (
        <p
          role='status'
          className={`mb-4 rounded-lg border px-3.5 py-2.5 text-sm ${
            status.tone === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-red-500/30 bg-red-500/10 text-red-300"
          }`}
        >
          {status.text}
        </p>
      )}
      {loading && <p className='mb-4 text-sm text-slate-500'>Loading settings…</p>}

      <div className='grid grid-cols-1 gap-5 md:grid-cols-2'>
        <div className={cardClass}>
          <div className='relative'>
            <div className='mb-5 font-sans text-base font-bold text-slate-100'>🚦 Site status</div>
            <div className='mb-4 flex items-start justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950 p-3.5'>
              <div>
                <label htmlFor='site-maintenance' className='text-sm font-medium text-slate-100'>
                  Maintenance mode
                </label>
                <p className='mt-0.5 text-xs text-slate-500'>
                  Everyone except admins sees a maintenance page and the API returns 503.
                </p>
              </div>
              <Switch
                id='site-maintenance'
                label='Maintenance mode'
                checked={form.maintenanceMode}
                disabled={disabled}
                onChange={next => setForm(prev => ({ ...prev, maintenanceMode: next }))}
              />
            </div>
            {renderField({ key: "maintenanceMessage", label: "Maintenance message", max: 300, multiline: true, placeholder: "We are making improvements. Please check back soon." })}
            <div className='flex items-start justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950 p-3.5'>
              <div>
                <label htmlFor='site-registration' className='text-sm font-medium text-slate-100'>
                  New registrations
                </label>
                <p className='mt-0.5 text-xs text-slate-500'>
                  When off, student and instructor sign-up is closed. Existing users can still log in.
                </p>
              </div>
              <Switch
                id='site-registration'
                label='New registrations'
                checked={form.registrationOpen}
                disabled={disabled}
                onChange={next => setForm(prev => ({ ...prev, registrationOpen: next }))}
              />
            </div>
          </div>
        </div>

        <div className={cardClass}>
          <div className='relative'>
            <div className='mb-5 font-sans text-base font-bold text-slate-100'>🏷️ Platform info</div>
            {PLATFORM_FIELDS.map(renderField)}
          </div>
        </div>

        <div className={cardClass}>
          <div className='relative'>
            <div className='mb-5 font-sans text-base font-bold text-slate-100'>🔍 SEO &amp; Meta</div>
            {SEO_FIELDS.map(renderField)}
          </div>
        </div>

        <div className={cardClass}>
          <div className='relative'>
            <div className='mb-5 font-sans text-base font-bold text-slate-100'>💬 WhatsApp button</div>
            {WHATSAPP_FIELDS.map(renderField)}
            <div className='mt-5 rounded-xl border border-slate-800 bg-slate-950 p-3.5 text-xs leading-5 text-slate-400'>
              <span className='font-semibold text-slate-200'>Commission, minimum payout and holding period</span>{" "}
              are managed in{" "}
              <Link href='/dashboard/admin/finance?tab=settings' className='font-semibold text-orange-400 underline'>
                Financial → Commission settings
              </Link>
              . Payment gateway keys stay in the server environment and are never stored in the dashboard.
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
