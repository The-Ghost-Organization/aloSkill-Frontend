"use client";

import { ExternalLink, Pencil, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import BundleCovers from "@/components/bundles/BundleCovers";
import { apiClient } from "@/lib/api/client";
import { type BundleView, formatTaka } from "@/lib/bundle/types";

type Eligible = { id: string; title: string; image: string | null; price: number };
type EligibleItems = { courses: Eligible[]; books: Eligible[] };
type Draft = {
  id: string | null;
  title: string;
  description: string;
  price: string;
  courseIds: string[];
  bookIds: string[];
  isActive: boolean;
};

const input =
  "w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500";

const statusOf = (b: BundleView) =>
  b.disabledByAdmin
    ? { text: "Turned off by admin", cls: "bg-red-50 text-red-700" }
    : !b.isActive
      ? { text: "Paused", cls: "bg-gray-100 text-gray-600" }
      : !b.available
        ? { text: "An item is unavailable", cls: "bg-amber-50 text-amber-700" }
        : { text: "Live", cls: "bg-emerald-50 text-emerald-700" };

export default function InstructorBundlesPage() {
  const [bundles, setBundles] = useState<BundleView[] | null>(null);
  const [eligible, setEligible] = useState<EligibleItems | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await apiClient.get<BundleView[]>("/bundle/instructor");
    if (r.success && r.data) {
      setBundles(r.data);
      setError(null);
    } else setError(r.message ?? "Could not load your bundles.");
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const openEditor = async (b?: BundleView) => {
    setFormError(null);
    setDraft({
      id: b?.id ?? null,
      title: b?.title ?? "",
      description: b?.description ?? "",
      price: b ? String(b.listPrice) : "",
      courseIds: b?.items.filter(i => i.type === "course").map(i => i.id) ?? [],
      bookIds: b?.items.filter(i => i.type === "ebook").map(i => i.id) ?? [],
      isActive: b?.isActive ?? true,
    });
    if (!eligible) {
      const r = await apiClient.get<EligibleItems>("/bundle/instructor/items");
      if (r.success && r.data) setEligible(r.data);
      else setFormError(r.message ?? "Could not load your courses and e-books.");
    }
  };

  const normalTotal = useMemo(() => {
    if (!draft || !eligible) return 0;
    const sum = (ids: string[], list: Eligible[]) =>
      ids.reduce((total, id) => total + (list.find(i => i.id === id)?.price ?? 0), 0);
    return sum(draft.courseIds, eligible.courses) + sum(draft.bookIds, eligible.books);
  }, [draft, eligible]);

  const toggle = (key: "courseIds" | "bookIds", id: string) =>
    setDraft(d =>
      d ? { ...d, [key]: d[key].includes(id) ? d[key].filter(x => x !== id) : [...d[key], id] } : d,
    );

  const itemCount = draft ? draft.courseIds.length + draft.bookIds.length : 0;
  const priceNumber = Number(draft?.price ?? 0);
  const canSave =
    draft &&
    draft.title.trim().length >= 3 &&
    itemCount >= 2 &&
    itemCount <= 20 &&
    priceNumber > 0 &&
    priceNumber < normalTotal;

  const save = async () => {
    if (!draft || !canSave) return;
    const payload = {
      title: draft.title.trim(),
      description: draft.description.trim() || null,
      price: Math.round(priceNumber * 100) / 100,
      courseIds: draft.courseIds,
      bookIds: draft.bookIds,
      isActive: draft.isActive,
    };
    setSaving(true);
    setFormError(null);
    const r = draft.id
      ? await apiClient.patch(`/bundle/instructor/${draft.id}`, payload)
      : await apiClient.post("/bundle/instructor", payload);
    setSaving(false);
    if (!r.success) {
      setFormError(r.message ?? "Could not save the bundle.");
      return;
    }
    setNotice(draft.id ? "Bundle updated." : "Bundle created.");
    setDraft(null);
    void load();
  };

  const remove = async (b: BundleView) => {
    if (!window.confirm(`Delete ${b.title}? Buyers will no longer see it. Past orders are not affected.`)) return;
    const r = await apiClient.delete(`/bundle/instructor/${b.id}`);
    if (!r.success) setError(r.message ?? "Could not delete the bundle.");
    else {
      setNotice("Bundle deleted.");
      void load();
    }
  };

  const picker = (label: string, key: "courseIds" | "bookIds", list: Eligible[]) => (
    <fieldset>
      <legend className='mb-1 text-xs font-semibold text-gray-500'>{label}</legend>
      {list.length === 0 ? (
        <p className='text-sm text-gray-400'>None available. Only published courses and approved e-books can be bundled.</p>
      ) : (
        <div className='max-h-48 space-y-1 overflow-y-auto rounded-lg border border-gray-100 p-2'>
          {list.map(item => (
            <label key={item.id} className='flex cursor-pointer items-center gap-2 rounded px-1 py-1 text-sm hover:bg-gray-50'>
              <input
                type='checkbox'
                className='accent-orange-500'
                checked={draft?.[key].includes(item.id) ?? false}
                onChange={() => toggle(key, item.id)}
              />
              <span className='flex-1 text-gray-800'>{item.title}</span>
              <span className='text-gray-500'>{formatTaka(item.price)}</span>
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );

  return (
    <div className='flex w-full flex-col gap-4 pb-8'>
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <div>
          <h1 className='text-xl font-bold text-gray-900'>Bundles</h1>
          <p className='mt-1 text-sm text-gray-500'>
            Sell several of your courses and e-books together for less. Your earnings and the platform commission are
            worked out on the bundle price.
          </p>
        </div>
        <button
          type='button'
          onClick={() => void openEditor()}
          className='inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-3.5 py-2 text-sm font-semibold text-white hover:bg-orange-600'
        >
          <Plus size={15} /> New bundle
        </button>
      </div>

      {notice && <p className='rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700'>{notice}</p>}
      {error && <p className='rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700'>{error}</p>}
      {!bundles && !error && <p className='py-10 text-center text-sm text-gray-500'>Loading bundles…</p>}
      {bundles?.length === 0 && (
        <div className='rounded-xl bg-white p-8 text-center text-sm text-gray-500'>
          You have no bundles yet. Create one from two or more of your courses and e-books.
        </div>
      )}

      <div className='grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3'>
        {bundles?.map(b => {
          const status = statusOf(b);
          return (
            <div key={b.id} className='flex flex-col overflow-hidden rounded-xl border border-gray-100 bg-white'>
              <BundleCovers items={b.items} />
              <div className='flex flex-1 flex-col gap-2 p-4'>
                <div className='flex items-start justify-between gap-2'>
                  <h2 className='font-semibold text-gray-900'>{b.title}</h2>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${status.cls}`}>{status.text}</span>
                </div>
                {b.disabledReason && <p className='text-xs text-red-600'>Admin note: {b.disabledReason}</p>}
                <p className='text-sm text-gray-600'>
                  {formatTaka(b.listPrice)} <span className='text-gray-400'>· normally {formatTaka(b.regularTotal)}</span>
                </p>
                <p className='text-xs text-gray-500'>
                  {b.items.length} items · {b.sales ?? 0} sold
                </p>
                <div className='mt-auto flex flex-wrap gap-2 pt-2'>
                  {b.isActive && !b.disabledByAdmin && b.available && (
                    <Link
                      href={`/bundles/${b.slug}`}
                      target='_blank'
                      className='inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50'
                    >
                      <ExternalLink size={13} /> View
                    </Link>
                  )}
                  <button
                    type='button'
                    onClick={() => void openEditor(b)}
                    className='inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50'
                  >
                    <Pencil size={13} /> Edit
                  </button>
                  <button
                    type='button'
                    onClick={() => void remove(b)}
                    className='inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50'
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {draft && (
        <div className='fixed inset-0 z-100 flex items-center justify-center bg-black/50 p-4' onClick={() => setDraft(null)}>
          <div
            role='dialog'
            aria-modal='true'
            aria-labelledby='bundle-dialog-title'
            className='max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6'
            onClick={e => e.stopPropagation()}
          >
            <div className='mb-4 flex items-center justify-between'>
              <h2 id='bundle-dialog-title' className='text-lg font-bold text-gray-900'>
                {draft.id ? "Edit bundle" : "New bundle"}
              </h2>
              <button type='button' aria-label='Close' onClick={() => setDraft(null)} className='text-gray-400'>
                <X size={18} />
              </button>
            </div>
            {formError && <p className='mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700'>{formError}</p>}
            <div className='space-y-4'>
              <label className='block'>
                <span className='mb-1 block text-xs font-semibold text-gray-500'>Title</span>
                <input
                  className={input}
                  value={draft.title}
                  maxLength={120}
                  onChange={e => setDraft({ ...draft, title: e.target.value })}
                />
              </label>
              <label className='block'>
                <span className='mb-1 block text-xs font-semibold text-gray-500'>Description (optional)</span>
                <textarea
                  className={`${input} min-h-20`}
                  value={draft.description}
                  maxLength={2000}
                  onChange={e => setDraft({ ...draft, description: e.target.value })}
                />
              </label>
              {!eligible && !formError && <p className='text-sm text-gray-500'>Loading your courses and e-books…</p>}
              {eligible && (
                <>
                  {picker("Courses", "courseIds", eligible.courses)}
                  {picker("E-books", "bookIds", eligible.books)}
                </>
              )}
              <div className='rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-600'>
                {itemCount} selected · normal total {formatTaka(normalTotal)}
                {itemCount < 2 && <span className='block text-xs text-gray-500'>Pick at least 2 items.</span>}
              </div>
              <label className='block'>
                <span className='mb-1 block text-xs font-semibold text-gray-500'>Bundle price (৳)</span>
                <input
                  className={input}
                  type='number'
                  min='0.01'
                  step='0.01'
                  value={draft.price}
                  onChange={e => setDraft({ ...draft, price: e.target.value })}
                />
                {priceNumber > 0 && normalTotal > 0 && priceNumber >= normalTotal && (
                  <span className='mt-1 block text-xs text-red-600'>The bundle price must be lower than the normal total.</span>
                )}
                {priceNumber > 0 && priceNumber < normalTotal && (
                  <span className='mt-1 block text-xs text-emerald-700'>
                    Buyers save {formatTaka(Math.round((normalTotal - priceNumber) * 100) / 100)}.
                  </span>
                )}
              </label>
              <label className='flex items-center gap-2 text-sm text-gray-800'>
                <input
                  type='checkbox'
                  className='accent-orange-500'
                  checked={draft.isActive}
                  onChange={e => setDraft({ ...draft, isActive: e.target.checked })}
                />
                On sale
              </label>
            </div>
            <div className='mt-5 flex justify-end gap-2'>
              <button
                type='button'
                onClick={() => setDraft(null)}
                className='rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50'
              >
                Cancel
              </button>
              <button
                type='button'
                disabled={!canSave || saving}
                onClick={() => void save()}
                className='rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-50'
              >
                {saving ? "Saving…" : "Save bundle"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
