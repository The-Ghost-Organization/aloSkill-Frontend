"use client";

import BundleCovers from "@/components/bundles/BundleCovers";
import { apiClient } from "@/lib/api/client";
import { type BundleView, formatTaka } from "@/lib/bundle/types";
import { ExternalLink, Minus, Pencil, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSellerShop } from "../SellerShopContext";

type Eligible = { id: string; title: string; image: string | null; price: number; stock: number };
type Draft = {
  id: string | null;
  title: string;
  description: string;
  price: string;
  items: Record<string, number>;
  isActive: boolean;
};

const input =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500";

const statusOf = (b: BundleView) =>
  b.disabledByAdmin
    ? { text: "Turned off by Aloskill", cls: "bg-red-50 text-red-700" }
    : !b.isActive
      ? { text: "Paused", cls: "bg-slate-100 text-slate-600" }
      : !b.available
        ? { text: "A product is unavailable", cls: "bg-amber-50 text-amber-700" }
        : { text: "Live", cls: "bg-emerald-50 text-emerald-700" };

export default function SellerCombosPage() {
  const { shop } = useSellerShop();
  const [combos, setCombos] = useState<BundleView[] | null>(null);
  const [eligible, setEligible] = useState<Eligible[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const r = await apiClient.get<BundleView[]>("/bundle/seller");
    if (r.success && r.data) {
      setCombos(r.data);
      setError("");
    } else setError(r.message ?? "Could not load your combo offers.");
  }, []);

  useEffect(() => {
    if (shop?.canSell) void load();
  }, [load, shop?.canSell]);

  const openEditor = async (b?: BundleView) => {
    setFormError("");
    setDraft({
      id: b?.id ?? null,
      title: b?.title ?? "",
      description: b?.description ?? "",
      price: b ? String(b.listPrice) : "",
      items: Object.fromEntries((b?.items ?? []).filter(i => i.type === "product").map(i => [i.id, i.quantity ?? 1])),
      isActive: b?.isActive ?? true,
    });
    if (!eligible) {
      const r = await apiClient.get<{ products: Eligible[] }>("/bundle/seller/items");
      if (r.success && r.data) setEligible(r.data.products);
      else setFormError(r.message ?? "Could not load your products.");
    }
  };

  const normalTotal = useMemo(() => {
    if (!draft || !eligible) return 0;
    return Object.entries(draft.items).reduce(
      (sum, [id, qty]) => sum + (eligible.find(p => p.id === id)?.price ?? 0) * qty,
      0
    );
  }, [draft, eligible]);

  const setQty = (id: string, qty: number) =>
    setDraft(d => {
      if (!d) return d;
      const items = { ...d.items };
      if (qty <= 0) delete items[id];
      else items[id] = Math.min(20, qty);
      return { ...d, items };
    });

  const count = draft ? Object.keys(draft.items).length : 0;
  const price = Number(draft?.price ?? 0);
  const canSave = Boolean(draft && draft.title.trim().length >= 3 && count >= 2 && count <= 20 && price > 0 && price < normalTotal);

  const save = async () => {
    if (!draft || !canSave) return;
    setSaving(true);
    setFormError("");
    const payload = {
      title: draft.title.trim(),
      description: draft.description.trim() || null,
      price: Math.round(price * 100) / 100,
      items: Object.entries(draft.items).map(([productId, quantity]) => ({ productId, quantity })),
      isActive: draft.isActive,
    };
    const r = draft.id
      ? await apiClient.patch(`/bundle/seller/${draft.id}`, payload)
      : await apiClient.post("/bundle/seller", payload);
    setSaving(false);
    if (!r.success) {
      setFormError(r.message ?? "Could not save the combo.");
      return;
    }
    setNotice(draft.id ? "Combo updated." : "Combo created. It is live for buyers now.");
    setDraft(null);
    void load();
  };

  const remove = async (b: BundleView) => {
    if (!window.confirm(`Delete ${b.title}? Buyers will no longer see it. Past orders are not affected.`)) return;
    const r = await apiClient.delete(`/bundle/seller/${b.id}`);
    if (!r.success) setError(r.message ?? "Could not delete the combo.");
    else {
      setNotice("Combo deleted.");
      void load();
    }
  };

  if (shop && !shop.canSell) {
    return (
      <p className='rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500'>
        Combo offers open once Aloskill approves your shop.
      </p>
    );
  }

  return (
    <div className='flex w-full flex-col gap-4 pb-8'>
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <p className='max-w-2xl text-sm text-slate-500'>
          Sell two or more of your products together for less, for example a pen set with a notebook. Your earning and
          Aloskill&apos;s commission are worked out on the combo price.
        </p>
        <button
          type='button'
          onClick={() => void openEditor()}
          className='inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-600'
        >
          <Plus className='h-4 w-4' /> New combo
        </button>
      </div>

      {notice ? <p className='rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700'>{notice}</p> : null}
      {error ? <p className='rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700'>{error}</p> : null}
      {!combos && !error ? <p className='py-10 text-center text-sm text-slate-500'>Loading combos…</p> : null}
      {combos?.length === 0 ? (
        <div className='rounded-2xl bg-white p-8 text-center text-sm text-slate-500'>
          No combo offers yet. Create one from two or more of your products that are on sale.
        </div>
      ) : null}

      <div className='grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3'>
        {combos?.map(b => {
          const status = statusOf(b);
          return (
            <div key={b.id} className='flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white'>
              <BundleCovers items={b.items} />
              <div className='flex flex-1 flex-col gap-2 p-4'>
                <div className='flex items-start justify-between gap-2'>
                  <h2 className='font-semibold text-slate-900'>{b.title}</h2>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${status.cls}`}>{status.text}</span>
                </div>
                {b.disabledReason ? <p className='text-xs text-red-600'>Aloskill note: {b.disabledReason}</p> : null}
                <p className='text-sm text-slate-600'>
                  {formatTaka(b.listPrice)} <span className='text-slate-400'>· normally {formatTaka(b.regularTotal)}</span>
                </p>
                <p className='text-xs text-slate-500'>
                  {b.items.map(i => `${i.quantity && i.quantity > 1 ? `${i.quantity} × ` : ""}${i.title}`).join(", ")}
                </p>
                <p className='text-xs text-slate-500'>{b.sales ?? 0} sold</p>
                <div className='mt-auto flex flex-wrap gap-2 pt-2'>
                  {b.isActive && !b.disabledByAdmin && b.available ? (
                    <Link
                      href={`/bundles/${b.slug}`}
                      className='inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50'
                    >
                      <ExternalLink className='h-3.5 w-3.5' /> View
                    </Link>
                  ) : null}
                  <button
                    type='button'
                    onClick={() => void openEditor(b)}
                    className='inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50'
                  >
                    <Pencil className='h-3.5 w-3.5' /> Edit
                  </button>
                  <button
                    type='button'
                    onClick={() => void remove(b)}
                    className='inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50'
                  >
                    <Trash2 className='h-3.5 w-3.5' /> Delete
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {draft ? (
        <div className='fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4' onClick={() => setDraft(null)}>
          <div
            role='dialog'
            aria-modal='true'
            aria-labelledby='combo-title'
            onClick={e => e.stopPropagation()}
            className='max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6'
          >
            <div className='mb-4 flex items-center justify-between'>
              <h2 id='combo-title' className='text-lg font-bold text-slate-900'>
                {draft.id ? "Edit combo" : "New combo"}
              </h2>
              <button type='button' aria-label='Close' onClick={() => setDraft(null)} className='text-slate-400'>
                <X className='h-5 w-5' />
              </button>
            </div>
            {formError ? <p className='mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700'>{formError}</p> : null}
            <div className='space-y-3'>
              <label className='block text-xs font-semibold text-slate-500'>
                Title
                <input className={`${input} mt-1`} value={draft.title} maxLength={120} onChange={e => setDraft({ ...draft, title: e.target.value })} placeholder='Exam starter pack' />
              </label>
              <label className='block text-xs font-semibold text-slate-500'>
                Description (optional)
                <textarea className={`${input} mt-1 min-h-20`} value={draft.description} maxLength={2000} onChange={e => setDraft({ ...draft, description: e.target.value })} />
              </label>

              <fieldset>
                <legend className='mb-1 text-xs font-semibold text-slate-500'>Products and quantities</legend>
                {!eligible ? (
                  <p className='text-sm text-slate-400'>Loading your products…</p>
                ) : eligible.length === 0 ? (
                  <p className='text-sm text-slate-400'>None available. Only your products that are on sale can go in a combo.</p>
                ) : (
                  <div className='max-h-64 space-y-1 overflow-y-auto rounded-lg border border-slate-100 p-2'>
                    {eligible.map(p => {
                      const qty = draft.items[p.id] ?? 0;
                      return (
                        <div key={p.id} className='flex items-center gap-2 rounded px-1 py-1.5 text-sm hover:bg-slate-50'>
                          <span className='flex-1 text-slate-800'>
                            {p.title}
                            <span className='block text-xs text-slate-400'>
                              {formatTaka(p.price)} · {p.stock} in stock
                            </span>
                          </span>
                          <div className='flex items-center gap-1'>
                            <button type='button' aria-label={`Fewer ${p.title}`} disabled={qty === 0} onClick={() => setQty(p.id, qty - 1)} className='rounded border border-slate-200 p-1 disabled:opacity-40'>
                              <Minus className='h-3 w-3' />
                            </button>
                            <span className='w-6 text-center font-semibold'>{qty}</span>
                            <button type='button' aria-label={`More ${p.title}`} disabled={qty >= 20} onClick={() => setQty(p.id, qty + 1)} className='rounded border border-slate-200 p-1 disabled:opacity-40'>
                              <Plus className='h-3 w-3' />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </fieldset>

              <label className='block text-xs font-semibold text-slate-500'>
                Combo price (৳)
                <input className={`${input} mt-1`} type='number' min='1' step='0.01' value={draft.price} onChange={e => setDraft({ ...draft, price: e.target.value })} />
              </label>
              <p className='text-xs text-slate-500'>
                {count} product{count === 1 ? "" : "s"} · normally {formatTaka(normalTotal)}
                {price > 0 && price < normalTotal ? ` · buyers save ${formatTaka(normalTotal - price)}` : ""}
                {price > 0 && normalTotal > 0 && price >= normalTotal ? " · the combo price must be lower than the normal total" : ""}
              </p>
              <label className='flex items-center gap-2 text-sm text-slate-700'>
                <input type='checkbox' className='accent-orange-500' checked={draft.isActive} onChange={e => setDraft({ ...draft, isActive: e.target.checked })} />
                Live (buyers can see it)
              </label>
            </div>
            <div className='mt-5 flex justify-end gap-2'>
              <button type='button' onClick={() => setDraft(null)} className='rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700'>
                Cancel
              </button>
              <button
                type='button'
                disabled={saving || !canSave}
                onClick={() => void save()}
                className='rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50'
              >
                {saving ? "Saving…" : "Save combo"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
