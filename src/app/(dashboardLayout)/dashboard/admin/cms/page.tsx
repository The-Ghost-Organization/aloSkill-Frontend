"use client";

import { ExternalLink, FileText, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { buttonClass, cardClass, EmptyRow, formatDateTime, inputClass, Notice } from "../AdminUi";
import { SectionHeader } from "../Components";
import { type AdminContentPage, deleteContentPage, listContentPages, saveContentPage } from "./content-pages.action";

/** Pages the footer already links to; creating them fills those links. */
const SUGGESTED = [
  { slug: "terms", title: "Terms & Conditions" },
  { slug: "privacy", title: "Privacy Policy" },
  { slug: "refund-policy", title: "Refund Policy" },
];
const publicPath = (slug: string) => (SUGGESTED.some(s => s.slug === slug) ? `/${slug}` : `/pages/${slug}`);

type Draft = { isNew: boolean; slug: string; title: string; body: string; metaDescription: string; isPublished: boolean };

export default function CMSPage() {
  const [pages, setPages] = useState<AdminContentPage[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const r = await listContentPages();
    if (r.success) setPages(r.data);
    else setError(r.message);
  };
  useEffect(() => {
    void load();
  }, []);

  const open = (p?: AdminContentPage, suggested?: { slug: string; title: string }) => {
    setError(null);
    setDraft(
      p
        ? { isNew: false, slug: p.slug, title: p.title, body: p.body, metaDescription: p.metaDescription ?? "", isPublished: p.isPublished }
        : { isNew: true, slug: suggested?.slug ?? "", title: suggested?.title ?? "", body: "", metaDescription: "", isPublished: false },
    );
  };

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    const r = await saveContentPage(draft.slug.trim(), {
      title: draft.title.trim(),
      body: draft.body,
      metaDescription: draft.metaDescription.trim() || null,
      isPublished: draft.isPublished,
    });
    setSaving(false);
    if (!r.success) {
      setError(r.message);
      return;
    }
    setNotice(`${r.data.title} saved${r.data.isPublished ? " and published" : " as a draft"}.`);
    setDraft(null);
    void load();
  };

  const remove = async (p: AdminContentPage) => {
    if (!window.confirm(`Delete ${p.title}? Its address will show "not found".`)) return;
    const r = await deleteContentPage(p.slug);
    if (!r.success) setError(r.message);
    else {
      setNotice(`${p.title} deleted.`);
      void load();
    }
  };

  const missing = SUGGESTED.filter(s => pages && !pages.some(p => p.slug === s.slug));

  return (
    <div className='animate-page-enter'>
      <SectionHeader title='CMS & Content' sub='Site pages such as terms, privacy and refund policy.' />
      {notice && <Notice tone='success'>{notice}</Notice>}
      {error && !draft && <Notice tone='error'>{error}</Notice>}

      {draft ? (
        <div className={`${cardClass} p-5`}>
          <h2 className='mb-4 font-semibold text-slate-100'>{draft.isNew ? "New page" : `Edit ${draft.title}`}</h2>
          {error && <Notice tone='error'>{error}</Notice>}
          <div className='grid grid-cols-1 gap-3 md:grid-cols-2'>
            <label className='flex flex-col gap-1'>
              <span className='font-mono text-[10px] uppercase tracking-widest text-slate-500'>Title</span>
              <input className={inputClass} value={draft.title} maxLength={150} onChange={e => setDraft({ ...draft, title: e.target.value })} />
            </label>
            <label className='flex flex-col gap-1'>
              <span className='font-mono text-[10px] uppercase tracking-widest text-slate-500'>Address</span>
              <input
                className={`${inputClass} font-mono`}
                value={draft.slug}
                disabled={!draft.isNew}
                maxLength={80}
                placeholder='e.g. shipping-policy'
                onChange={e => setDraft({ ...draft, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") })}
              />
              <span className='text-[11px] text-slate-500'>{draft.slug ? `Shown at ${publicPath(draft.slug)}` : "Lowercase letters, numbers and dashes."}</span>
            </label>
            <label className='flex flex-col gap-1 md:col-span-2'>
              <span className='font-mono text-[10px] uppercase tracking-widest text-slate-500'>Search description (optional)</span>
              <input className={inputClass} value={draft.metaDescription} maxLength={300} onChange={e => setDraft({ ...draft, metaDescription: e.target.value })} />
            </label>
            <label className='flex flex-col gap-1 md:col-span-2'>
              <span className='font-mono text-[10px] uppercase tracking-widest text-slate-500'>Content</span>
              <textarea
                className={`${inputClass} min-h-[360px] font-mono leading-6`}
                value={draft.body}
                maxLength={100000}
                onChange={e => setDraft({ ...draft, body: e.target.value })}
              />
              <span className='text-[11px] text-slate-500'>
                Start a line with &quot;# &quot; for a heading, &quot;## &quot; for a sub-heading and &quot;- &quot; for a bullet. Leave a blank line between paragraphs.
              </span>
            </label>
            <label className='flex items-center gap-2 text-sm text-slate-200'>
              <input type='checkbox' className='accent-orange-500' checked={draft.isPublished} onChange={e => setDraft({ ...draft, isPublished: e.target.checked })} />
              Published (visible to everyone)
            </label>
          </div>
          <div className='mt-5 flex justify-end gap-2'>
            <button type='button' onClick={() => setDraft(null)} className={buttonClass.ghost}>
              Cancel
            </button>
            <button
              type='button'
              disabled={saving || draft.title.trim().length < 2 || !draft.slug}
              onClick={() => void save()}
              className={buttonClass.primary}
            >
              {saving ? "Saving…" : "Save page"}
            </button>
          </div>
        </div>
      ) : (
        <>
          {missing.length > 0 && (
            <div className={`${cardClass} mb-4 p-4`}>
              <p className='mb-3 text-sm text-slate-300'>
                The site footer links to these pages, but they have not been written yet, so visitors see &quot;not found&quot;:
              </p>
              <div className='flex flex-wrap gap-2'>
                {missing.map(s => (
                  <button key={s.slug} type='button' onClick={() => open(undefined, s)} className={buttonClass.ghost}>
                    <Plus size={13} /> {s.title}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className='mb-3 flex justify-end'>
            <button type='button' onClick={() => open()} className={buttonClass.primary}>
              <Plus size={14} /> New page
            </button>
          </div>
          <div className={`${cardClass} overflow-x-auto`}>
            {!pages && !error && <EmptyRow>Loading pages…</EmptyRow>}
            {pages?.length === 0 && <EmptyRow>No pages yet.</EmptyRow>}
            {pages && pages.length > 0 && (
              <table className='w-full min-w-[640px] text-left text-sm'>
                <thead className='border-b border-slate-800 font-mono text-[10px] uppercase tracking-widest text-slate-500'>
                  <tr>
                    <th className='px-5 py-3 font-medium'>Page</th>
                    <th className='px-3 py-3 font-medium'>Status</th>
                    <th className='px-3 py-3 font-medium'>Updated</th>
                    <th className='px-5 py-3' />
                  </tr>
                </thead>
                <tbody>
                  {pages.map(p => (
                    <tr key={p.id} className='border-b border-slate-800/70 last:border-0'>
                      <td className='px-5 py-3'>
                        <button type='button' onClick={() => open(p)} className='flex items-center gap-2 text-left font-semibold text-slate-100 hover:text-orange-400'>
                          <FileText size={14} className='text-slate-500' /> {p.title}
                        </button>
                        <div className='pl-6 font-mono text-xs text-slate-500'>{publicPath(p.slug)}</div>
                      </td>
                      <td className='px-3 py-3'>
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                            p.isPublished ? "bg-emerald-500/10 text-emerald-400" : "bg-slate-500/10 text-slate-400"
                          }`}
                        >
                          {p.isPublished ? "Published" : "Draft"}
                        </span>
                      </td>
                      <td className='px-3 py-3 text-xs text-slate-400'>{formatDateTime(p.updatedAt)}</td>
                      <td className='px-5 py-3'>
                        <div className='flex justify-end gap-2'>
                          {p.isPublished && (
                            <Link href={publicPath(p.slug)} target='_blank' className={buttonClass.ghost}>
                              <ExternalLink size={13} /> View
                            </Link>
                          )}
                          <button type='button' onClick={() => void remove(p)} className={buttonClass.danger} aria-label={`Delete ${p.title}`}>
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
