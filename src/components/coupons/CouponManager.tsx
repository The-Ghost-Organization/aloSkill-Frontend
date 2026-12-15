"use client";

import { Pencil, Plus, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiClient } from "@/lib/api/client";

/**
 * Coupon list and editor shared by Admin → Coupons (platform coupons, dark
 * theme) and Instructor → Coupons (own coupons, light theme). The server
 * decides ownership and who pays for the discount.
 */
type Mode = "admin" | "instructor" | "seller";
type Scope = "ALL" | "COURSES" | "BOOKS" | "PRODUCTS";
type Coupon = {
  id: string;
  code: string;
  description: string | null;
  discountType: "PERCENT" | "FIXED";
  discountValue: number;
  maxDiscount: number | null;
  minOrderAmount: number | null;
  scope: Scope;
  startsAt: string | null;
  endsAt: string | null;
  usageLimit: number | null;
  perUserLimit: number;
  isActive: boolean;
  state: "ACTIVE" | "SCHEDULED" | "EXPIRED" | "DISABLED" | "USED_UP";
  usedCount: number;
  totalDiscount: number;
  owner: string;
  instructorId: string | null;
  sellerOnly?: boolean;
};
type ListResponse = {
  items: Coupon[];
  summary: { active: number; redemptions: number; totalDiscount: number };
  pagination: { page: number; limit: number; total: number; hasMore: boolean };
};
type Draft = {
  code: string;
  description: string;
  discountType: "PERCENT" | "FIXED";
  discountValue: string;
  maxDiscount: string;
  minOrderAmount: string;
  scope: Scope;
  startsAt: string;
  endsAt: string;
  usageLimit: string;
  perUserLimit: string;
  isActive: boolean;
};

const EMPTY: Draft = {
  code: "",
  description: "",
  discountType: "PERCENT",
  discountValue: "",
  maxDiscount: "",
  minOrderAmount: "",
  scope: "ALL",
  startsAt: "",
  endsAt: "",
  usageLimit: "",
  perUserLimit: "1",
  isActive: true,
};

const SCOPES: [Scope, string][] = [
  ["ALL", "All items"],
  ["COURSES", "Courses only"],
  ["BOOKS", "Books only"],
  ["PRODUCTS", "Products only"],
];
const STATE_TEXT: Record<Coupon["state"], string> = {
  ACTIVE: "Active",
  SCHEDULED: "Scheduled",
  EXPIRED: "Expired",
  DISABLED: "Disabled",
  USED_UP: "Used up",
};

const THEMES = {
  admin: {
    card: "bg-slate-900 border border-slate-800 rounded-2xl",
    text: "text-slate-100",
    muted: "text-slate-500",
    input:
      "w-full bg-slate-950 border border-slate-800 rounded-lg py-2 px-3 text-sm text-slate-100 outline-none focus:border-orange-500",
    row: "border-b border-slate-800/70",
    ghost: "border border-slate-700 text-slate-300 hover:bg-slate-800",
    modal: "bg-slate-900 border border-slate-800",
    state: {
      ACTIVE: "bg-emerald-500/10 text-emerald-400",
      SCHEDULED: "bg-blue-500/10 text-blue-400",
      EXPIRED: "bg-slate-500/10 text-slate-400",
      DISABLED: "bg-slate-500/10 text-slate-400",
      USED_UP: "bg-amber-500/10 text-amber-400",
    },
  },
  instructor: {
    card: "bg-white border border-gray-100 rounded-xl",
    text: "text-gray-900",
    muted: "text-gray-500",
    input:
      "w-full bg-white border border-gray-200 rounded-lg py-2 px-3 text-sm text-gray-900 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500",
    row: "border-b border-gray-100",
    ghost: "border border-gray-200 text-gray-700 hover:bg-gray-50",
    modal: "bg-white border border-gray-200",
    state: {
      ACTIVE: "bg-emerald-50 text-emerald-700",
      SCHEDULED: "bg-blue-50 text-blue-700",
      EXPIRED: "bg-gray-100 text-gray-500",
      DISABLED: "bg-gray-100 text-gray-500",
      USED_UP: "bg-amber-50 text-amber-700",
    },
  },
} as const;

const toLocalInput = (iso: string | null): string => {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const describe = (c: Coupon): string =>
  `${c.discountType === "PERCENT" ? `${c.discountValue}%` : `৳${c.discountValue}`} off ${
    SCOPES.find(s => s[0] === c.scope)?.[1].toLowerCase() ?? "all items"
  }${c.maxDiscount ? `, up to ৳${c.maxDiscount}` : ""}${c.minOrderAmount ? `, min ৳${c.minOrderAmount}` : ""}`;
const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";

export default function CouponManager({ mode }: { mode: Mode }) {
  const t = THEMES[mode === "admin" ? "admin" : "instructor"];
  const base = mode === "admin" ? "/coupon/admin" : mode === "seller" ? "/coupon/seller" : "/coupon/instructor";
  const [data, setData] = useState<ListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await apiClient.get<ListResponse>(`${base}?page=${page}&limit=20`);
    if (r.success && r.data) {
      setData(r.data);
      setError(null);
    } else setError(r.message ?? "Could not load coupons.");
  }, [base, page]);
  useEffect(() => {
    void load();
  }, [load]);

  const openEdit = (c?: Coupon) =>
    setEditing({
      id: c?.id ?? null,
      draft: c
        ? {
            code: c.code,
            description: c.description ?? "",
            discountType: c.discountType,
            discountValue: String(c.discountValue),
            maxDiscount: c.maxDiscount === null ? "" : String(c.maxDiscount),
            minOrderAmount: c.minOrderAmount === null ? "" : String(c.minOrderAmount),
            scope: c.scope,
            startsAt: toLocalInput(c.startsAt),
            endsAt: toLocalInput(c.endsAt),
            usageLimit: c.usageLimit === null ? "" : String(c.usageLimit),
            perUserLimit: String(c.perUserLimit),
            isActive: c.isActive,
          }
        : { ...EMPTY },
    });

  const save = async () => {
    if (!editing) return;
    const d = editing.draft;
    const num = (v: string) => (v.trim() === "" ? null : Number(v));
    const payload = {
      code: d.code.trim().toUpperCase(),
      description: d.description.trim() || null,
      discountType: d.discountType,
      discountValue: Number(d.discountValue),
      maxDiscount: d.discountType === "PERCENT" ? num(d.maxDiscount) : null,
      minOrderAmount: num(d.minOrderAmount),
      scope: d.scope,
      startsAt: d.startsAt ? new Date(d.startsAt).toISOString() : null,
      endsAt: d.endsAt ? new Date(d.endsAt).toISOString() : null,
      usageLimit: num(d.usageLimit),
      perUserLimit: Number(d.perUserLimit || 1),
      isActive: d.isActive,
    };
    setSaving(true);
    setFormError(null);
    const r = editing.id
      ? await apiClient.patch(`${base}/${editing.id}`, payload)
      : await apiClient.post(base, payload);
    setSaving(false);
    if (!r.success) {
      setFormError(r.message ?? "Could not save the coupon.");
      return;
    }
    setNotice(editing.id ? `Coupon ${payload.code} updated.` : `Coupon ${payload.code} created.`);
    setEditing(null);
    void load();
  };

  const remove = async (c: Coupon) => {
    if (!window.confirm(`Delete coupon ${c.code}? Buyers will no longer be able to use it.`)) return;
    const r = await apiClient.delete(`${base}/${c.id}`);
    if (!r.success) setError(r.message ?? "Could not delete the coupon.");
    else {
      setNotice(`Coupon ${c.code} deleted.`);
      void load();
    }
  };

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setEditing(prev => (prev ? { ...prev, draft: { ...prev.draft, [key]: value } } : prev));

  const field = (label: string, node: React.ReactNode, hint?: string) => (
    <label className='block'>
      <span className={`mb-1 block text-xs font-semibold ${t.muted}`}>{label}</span>
      {node}
      {hint && <span className={`mt-1 block text-[11px] ${t.muted}`}>{hint}</span>}
    </label>
  );

  return (
    <div>
      <div className='mb-4 flex flex-wrap items-center justify-between gap-3'>
        <p className={`text-sm ${t.muted}`}>
          {mode === "admin"
            ? "Platform coupons work on any item and the platform pays the discount. Instructor and seller coupons are listed too."
            : mode === "seller"
              ? "Your coupons only work on your own products, and the discount comes out of your earnings."
              : "Your coupons only work on your own courses, books and products, and the discount comes out of your earnings."}
        </p>
        <button
          type='button'
          onClick={() => openEdit()}
          className='inline-flex items-center gap-1.5 rounded-lg bg-linear-to-br from-orange-500 to-orange-700 px-3.5 py-2 text-sm font-semibold text-white shadow'
        >
          <Plus size={15} /> New coupon
        </button>
      </div>

      <div className='mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3'>
        {[
          ["Active coupons", data ? data.summary.active : "…"],
          ["Times used", data ? data.summary.redemptions : "…"],
          ["Total discount given", data ? `৳${data.summary.totalDiscount.toLocaleString()}` : "…"],
        ].map(([label, value]) => (
          <div key={String(label)} className={`${t.card} p-4`}>
            <div className={`text-xl font-bold ${t.text}`}>{value}</div>
            <div className={`text-xs ${t.muted}`}>{label}</div>
          </div>
        ))}
      </div>

      {notice && <p className='mb-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-600'>{notice}</p>}
      {error && <p className='mb-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-500'>{error}</p>}

      <div className={`${t.card} overflow-x-auto`}>
        {!data && !error && <p className={`p-8 text-center text-sm ${t.muted}`}>Loading coupons…</p>}
        {data && data.items.length === 0 && (
          <p className={`p-8 text-center text-sm ${t.muted}`}>No coupons yet. Create one to offer a discount.</p>
        )}
        {data && data.items.length > 0 && (
          <table className='w-full min-w-[760px] text-left text-sm'>
            <thead className={`${t.row} text-xs uppercase tracking-wide ${t.muted}`}>
              <tr>
                <th className='px-4 py-3 font-medium'>Code</th>
                <th className='px-3 py-3 font-medium'>Discount</th>
                {mode === "admin" && <th className='px-3 py-3 font-medium'>Paid by</th>}
                <th className='px-3 py-3 font-medium'>Valid</th>
                <th className='px-3 py-3 font-medium'>Used</th>
                <th className='px-3 py-3 font-medium'>Status</th>
                <th className='px-4 py-3' />
              </tr>
            </thead>
            <tbody>
              {data.items.map(c => (
                <tr key={c.id} className={`${t.row} last:border-0`}>
                  <td className='px-4 py-3'>
                    <div className={`font-mono font-semibold ${t.text}`}>{c.code}</div>
                    {c.description && <div className={`text-xs ${t.muted}`}>{c.description}</div>}
                  </td>
                  <td className={`px-3 py-3 ${t.text}`}>{describe(c)}</td>
                  {mode === "admin" && <td className={`px-3 py-3 ${t.text}`}>{c.owner}</td>}
                  <td className={`px-3 py-3 text-xs ${t.muted}`}>
                    {fmtDate(c.startsAt)} → {fmtDate(c.endsAt)}
                  </td>
                  <td className={`px-3 py-3 ${t.text}`}>
                    {c.usedCount}
                    {c.usageLimit !== null ? ` / ${c.usageLimit}` : ""}
                    <div className={`text-xs ${t.muted}`}>৳{c.totalDiscount.toLocaleString()} off</div>
                  </td>
                  <td className='px-3 py-3'>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${t.state[c.state]}`}>{STATE_TEXT[c.state]}</span>
                  </td>
                  <td className='px-4 py-3'>
                    {(mode !== "admin" || (c.instructorId === null && !c.sellerOnly)) && (
                      <div className='flex justify-end gap-2'>
                        <button type='button' aria-label={`Edit ${c.code}`} onClick={() => openEdit(c)} className={`rounded-lg p-1.5 ${t.ghost}`}>
                          <Pencil size={14} />
                        </button>
                        <button
                          type='button'
                          aria-label={`Delete ${c.code}`}
                          onClick={() => void remove(c)}
                          className='rounded-lg border border-red-500/30 p-1.5 text-red-500 hover:bg-red-500/10'
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {data && data.pagination.total > data.pagination.limit && (
          <div className={`flex items-center justify-between px-4 py-3 text-xs ${t.muted}`}>
            <span>
              Page {data.pagination.page} of {Math.ceil(data.pagination.total / data.pagination.limit)}
            </span>
            <span className='flex gap-2'>
              <button type='button' disabled={page <= 1} onClick={() => setPage(p => p - 1)} className={`rounded px-2 py-1 disabled:opacity-40 ${t.ghost}`}>
                Previous
              </button>
              <button type='button' disabled={!data.pagination.hasMore} onClick={() => setPage(p => p + 1)} className={`rounded px-2 py-1 disabled:opacity-40 ${t.ghost}`}>
                Next
              </button>
            </span>
          </div>
        )}
      </div>

      {editing && (
        <div className='fixed inset-0 z-100 flex items-center justify-center bg-black/60 p-4' onClick={() => setEditing(null)}>
          <div
            role='dialog'
            aria-modal='true'
            aria-labelledby='coupon-dialog-title'
            className={`max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl p-6 ${t.modal}`}
            onClick={e => e.stopPropagation()}
          >
            <div className='mb-4 flex items-center justify-between'>
              <h2 id='coupon-dialog-title' className={`text-lg font-bold ${t.text}`}>
                {editing.id ? "Edit coupon" : "New coupon"}
              </h2>
              <button type='button' aria-label='Close' onClick={() => setEditing(null)} className={t.muted}>
                <X size={18} />
              </button>
            </div>
            {formError && <p className='mb-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-500'>{formError}</p>}
            <div className='grid grid-cols-2 gap-3'>
              <div className='col-span-2'>
                {field(
                  "Code",
                  <input className={`${t.input} font-mono uppercase`} value={editing.draft.code} maxLength={40} onChange={e => set("code", e.target.value)} placeholder='EID25' />,
                  "3-40 letters, numbers, - or _. Buyers type this at checkout."
                )}
              </div>
              <div className='col-span-2'>
                {field("Description (optional)", <input className={t.input} value={editing.draft.description} maxLength={200} onChange={e => set("description", e.target.value)} />)}
              </div>
              {field(
                "Type",
                <select className={t.input} value={editing.draft.discountType} onChange={e => set("discountType", e.target.value as Draft["discountType"])}>
                  <option value='PERCENT'>Percentage</option>
                  <option value='FIXED'>Fixed amount (৳)</option>
                </select>
              )}
              {field(
                editing.draft.discountType === "PERCENT" ? "Percent off" : "Amount off (৳)",
                <input className={t.input} type='number' min='0.01' step='0.01' max={editing.draft.discountType === "PERCENT" ? 100 : undefined} value={editing.draft.discountValue} onChange={e => set("discountValue", e.target.value)} />
              )}
              {editing.draft.discountType === "PERCENT" &&
                field("Maximum discount (৳, optional)", <input className={t.input} type='number' min='0.01' step='0.01' value={editing.draft.maxDiscount} onChange={e => set("maxDiscount", e.target.value)} />)}
              {field("Minimum spend (৳, optional)", <input className={t.input} type='number' min='0.01' step='0.01' value={editing.draft.minOrderAmount} onChange={e => set("minOrderAmount", e.target.value)} />)}
              {mode !== "seller" && field(
                "Applies to",
                <select className={t.input} value={editing.draft.scope} onChange={e => set("scope", e.target.value as Scope)}>
                  {SCOPES.map(([v, l]) => (
                    <option key={v} value={v}>
                      {mode === "admin" ? l : `My ${l.toLowerCase()}`}
                    </option>
                  ))}
                </select>
              )}
              {field("Starts (optional)", <input className={t.input} type='datetime-local' value={editing.draft.startsAt} onChange={e => set("startsAt", e.target.value)} />)}
              {field("Ends (optional)", <input className={t.input} type='datetime-local' value={editing.draft.endsAt} onChange={e => set("endsAt", e.target.value)} />)}
              {field("Total uses (optional)", <input className={t.input} type='number' min='1' step='1' value={editing.draft.usageLimit} onChange={e => set("usageLimit", e.target.value)} />, "Leave empty for unlimited.")}
              {field("Uses per buyer", <input className={t.input} type='number' min='1' max='100' step='1' value={editing.draft.perUserLimit} onChange={e => set("perUserLimit", e.target.value)} />)}
              <label className={`col-span-2 flex items-center gap-2 text-sm ${t.text}`}>
                <input type='checkbox' checked={editing.draft.isActive} onChange={e => set("isActive", e.target.checked)} className='accent-orange-500' />
                Active
              </label>
            </div>
            <div className='mt-5 flex justify-end gap-2'>
              <button type='button' onClick={() => setEditing(null)} className={`rounded-lg px-4 py-2 text-sm font-semibold ${t.ghost}`}>
                Cancel
              </button>
              <button
                type='button'
                disabled={saving || !editing.draft.code.trim() || !editing.draft.discountValue}
                onClick={() => void save()}
                className='rounded-lg bg-linear-to-br from-orange-500 to-orange-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50'
              >
                {saving ? "Saving…" : "Save coupon"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
