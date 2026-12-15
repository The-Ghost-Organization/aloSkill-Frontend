"use client";

import { apiClient } from "@/lib/api/client";
import type { Shop } from "@/lib/seller/types";
import { Loader2, Search, Store, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import ProductCategories from "./ProductCategories";

type SellerRow = Shop & {
  email: string;
  accountStatus: string;
  emailVerified: boolean;
  productCount: number;
  productCommissionRate: number | null;
};
type SellerDetail = Omit<SellerRow, "productCount"> & { phoneNumber: string | null };
type ListResponse = {
  items: SellerRow[];
  pagination: { page: number; limit: number; total: number; hasMore: boolean };
};

const FILTERS: [string, string][] = [
  ["all", "All"],
  ["PENDING", "Waiting for review"],
  ["APPROVED", "Active"],
  ["SUSPENDED", "Suspended"],
  ["REJECTED", "Rejected"],
];

const box = "rounded-2xl border border-slate-800 bg-slate-900";
const inputCls =
  "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-orange-500";

function stateOf(s: Shop) {
  if (s.suspended) return { text: "Suspended", cls: "bg-red-500/10 text-red-400" };
  if (s.status === "APPROVED") return { text: "Active", cls: "bg-emerald-500/10 text-emerald-400" };
  if (s.status === "REJECTED") return { text: "Rejected", cls: "bg-slate-500/10 text-slate-400" };
  return { text: "Waiting for review", cls: "bg-amber-500/10 text-amber-400" };
}

export default function AdminSellersPage() {
  const [tab, setTab] = useState<"sellers" | "categories">("sellers");
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ListResponse | null>(null);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setData(null);
    const r = await apiClient.get<ListResponse>(
      `/seller/admin?status=${status}&page=${page}${query ? `&search=${encodeURIComponent(query)}` : ""}`
    );
    if (r.success && r.data) {
      setData(r.data);
      setError("");
    } else setError(r.message || "Sellers could not be loaded.");
  }, [status, page, query]);

  useEffect(() => {
    if (tab === "sellers") void load();
  }, [load, tab]);

  return (
    <main className='min-w-0 space-y-6 text-slate-100'>
      <header>
        <h1 className='text-2xl font-bold'>Educational tools sellers</h1>
        <p className='mt-1 text-sm text-slate-400'>
          Shops that sell books, stationery, toys and learning tools through Aloskill. New shops and their products are
          approved in{" "}
          <Link href='/dashboard/admin/approvals' className='text-orange-400 underline'>
            Approvals
          </Link>
          ; stock is received in{" "}
          <Link href='/dashboard/admin/products' className='text-orange-400 underline'>
            Products
          </Link>
          .
        </p>
      </header>

      <div className='flex gap-2'>
        {(
          [
            ["sellers", "Sellers"],
            ["categories", "Product categories"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type='button'
            aria-pressed={tab === value}
            onClick={() => setTab(value)}
            className={`rounded px-3 py-2 text-sm ${tab === value ? "bg-orange-500 text-white" : "bg-slate-800 text-slate-300 hover:bg-slate-700"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "categories" ? (
        <ProductCategories />
      ) : (
        <section className={`${box} overflow-hidden`}>
          <div className='flex flex-wrap items-center gap-2 border-b border-slate-800 p-4'>
            {FILTERS.map(([value, label]) => (
              <button
                key={value}
                type='button'
                aria-pressed={status === value}
                onClick={() => {
                  setStatus(value);
                  setPage(1);
                }}
                className={`rounded px-3 py-2 text-sm ${status === value ? "bg-slate-700 text-white" : "text-slate-400 hover:bg-slate-800"}`}
              >
                {label}
              </button>
            ))}
            <form
              className='relative ml-auto w-full sm:w-72'
              onSubmit={e => {
                e.preventDefault();
                setQuery(search.trim());
                setPage(1);
              }}
            >
              <Search className='absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500' />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder='Search shop, name, email, district'
                className={`${inputCls} pl-9`}
                aria-label='Search sellers'
              />
            </form>
          </div>
          {error ? <p className='p-4 text-sm text-red-400'>{error}</p> : null}
          {!data && !error ? <p className='p-8 text-center text-sm text-slate-400'>Loading sellers…</p> : null}
          {data && !data.items.length ? <p className='p-8 text-center text-sm text-slate-400'>No sellers here.</p> : null}
          {data && data.items.length ? (
            <div className='overflow-x-auto'>
              <table className='w-full min-w-[820px] text-left text-sm'>
                <thead className='border-b border-slate-800 text-xs uppercase text-slate-500'>
                  <tr>
                    <th className='p-3 font-medium'>Shop</th>
                    <th className='p-3 font-medium'>Contact</th>
                    <th className='p-3 font-medium'>Products</th>
                    <th className='p-3 font-medium'>Commission</th>
                    <th className='p-3 font-medium'>Status</th>
                    <th className='p-3' />
                  </tr>
                </thead>
                <tbody>
                  {data.items.map(s => {
                    const st = stateOf(s);
                    return (
                      <tr key={s.id} className='border-b border-slate-800/70 last:border-0'>
                        <td className='p-3'>
                          <div className='flex items-center gap-3'>
                            <div className='flex h-9 w-9 items-center justify-center overflow-hidden rounded-lg bg-slate-800 text-slate-500'>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              {s.logoUrl ? <img src={s.logoUrl} alt='' className='h-full w-full object-cover' /> : <Store className='h-4 w-4' />}
                            </div>
                            <div>
                              <p className='font-semibold'>{s.displayName}</p>
                              <p className='text-xs text-slate-500'>{s.district}</p>
                            </div>
                          </div>
                        </td>
                        <td className='p-3'>
                          <p>{s.contactName}</p>
                          <p className='text-xs text-slate-500'>
                            {s.email}
                            {s.emailVerified ? "" : " · email not verified"}
                          </p>
                        </td>
                        <td className='p-3'>{s.productCount}</td>
                        <td className='p-3'>{s.productCommissionRate === null ? "Global rate" : `${s.productCommissionRate}%`}</td>
                        <td className='p-3'>
                          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${st.cls}`}>{st.text}</span>
                        </td>
                        <td className='p-3 text-right'>
                          <button type='button' onClick={() => setOpenId(s.id)} className='font-semibold text-orange-400 hover:text-orange-300'>
                            Manage
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
          {data && data.pagination.total > data.pagination.limit ? (
            <footer className='flex items-center justify-between border-t border-slate-800 p-4 text-sm'>
              <span className='text-slate-400'>
                Page {data.pagination.page} of {Math.ceil(data.pagination.total / data.pagination.limit)}
              </span>
              <span className='flex gap-2'>
                <button type='button' disabled={page <= 1} onClick={() => setPage(p => p - 1)} className='rounded border border-slate-700 px-3 py-1.5 disabled:opacity-40'>
                  Previous
                </button>
                <button type='button' disabled={!data.pagination.hasMore} onClick={() => setPage(p => p + 1)} className='rounded border border-slate-700 px-3 py-1.5 disabled:opacity-40'>
                  Next
                </button>
              </span>
            </footer>
          ) : null}
        </section>
      )}

      {openId ? (
        <SellerDrawer
          id={openId}
          onClose={() => setOpenId(null)}
          onChanged={() => void load()}
        />
      ) : null}
    </main>
  );
}

function SellerDrawer({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const [seller, setSeller] = useState<SellerDetail | null>(null);
  const [note, setNote] = useState("");
  const [rate, setRate] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    const r = await apiClient.get<SellerDetail>(`/seller/admin/${id}`);
    if (r.success && r.data) {
      setSeller(r.data);
      setRate(r.data.productCommissionRate === null ? "" : String(r.data.productCommissionRate));
    } else setMessage({ ok: false, text: r.message || "Seller could not be loaded." });
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(action: "APPROVE" | "REJECT" | "SUSPEND" | "UNSUSPEND") {
    if ((action === "REJECT" || action === "SUSPEND") && note.trim().length < 5) {
      setMessage({ ok: false, text: "Give the seller a reason of at least 5 characters." });
      return;
    }
    const verb = { APPROVE: "Approve", REJECT: "Reject", SUSPEND: "Suspend", UNSUSPEND: "Restore" }[action];
    if (!window.confirm(`${verb} ${seller?.displayName ?? "this shop"}?`)) return;
    setBusy(true);
    const r = await apiClient.patch(`/seller/admin/${id}`, { action, ...(note.trim() ? { note: note.trim() } : {}) });
    setBusy(false);
    setMessage({ ok: r.success, text: r.success ? "Saved. The seller was notified." : r.message || "Could not save." });
    if (r.success) {
      setNote("");
      await load();
      onChanged();
    }
  }

  async function saveRate() {
    const value = rate.trim() === "" ? null : Number(rate);
    if (value !== null && (!Number.isFinite(value) || value < 0 || value > 100)) {
      setMessage({ ok: false, text: "Enter a commission between 0 and 100, or leave it empty for the global rate." });
      return;
    }
    setBusy(true);
    const r = await apiClient.patch(`/seller/admin/${id}/commission`, {
      productCommissionRate: value === null ? null : Math.round(value * 100) / 100,
    });
    setBusy(false);
    setMessage({ ok: r.success, text: r.success ? "Commission saved for future sales." : r.message || "Could not save." });
    if (r.success) {
      await load();
      onChanged();
    }
  }

  return (
    <div className='fixed inset-0 z-[100] flex justify-end bg-black/60' onClick={onClose}>
      <aside
        role='dialog'
        aria-modal='true'
        aria-label='Seller details'
        onClick={e => e.stopPropagation()}
        className='h-full w-full max-w-lg overflow-y-auto border-l border-slate-800 bg-slate-950 p-6 text-slate-100'
      >
        <div className='mb-4 flex items-center justify-between'>
          <h2 className='text-lg font-bold'>{seller?.displayName ?? "Seller"}</h2>
          <button type='button' aria-label='Close' onClick={onClose} className='text-slate-400 hover:text-white'>
            <X className='h-5 w-5' />
          </button>
        </div>
        {message ? (
          <p className={`mb-4 rounded-lg px-3 py-2 text-sm ${message.ok ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"}`}>
            {message.text}
          </p>
        ) : null}
        {!seller ? (
          <Loader2 className='h-5 w-5 animate-spin text-slate-500' />
        ) : (
          <div className='space-y-5'>
            <dl className='grid grid-cols-2 gap-3 text-sm'>
              {(
                [
                  ["Status", stateOf(seller).text],
                  ["Contact", seller.contactName],
                  ["Mobile", seller.phoneNumber ?? `•••• ${seller.phoneLastFour}`],
                  ["Email", `${seller.email}${seller.emailVerified ? "" : " (not verified)"}`],
                  ["Address", seller.address],
                  ["District", seller.district],
                  ["Joined", new Date(seller.createdAt).toLocaleDateString("en-BD")],
                  ["Account", seller.accountStatus],
                ] as const
              ).map(([label, value]) => (
                <div key={label} className='min-w-0'>
                  <dt className='text-xs uppercase text-slate-500'>{label}</dt>
                  <dd className='mt-0.5 break-words'>{value}</dd>
                </div>
              ))}
            </dl>
            {seller.reviewNote ? <p className='text-sm text-amber-300'>Review note: {seller.reviewNote}</p> : null}
            {seller.suspendReason ? <p className='text-sm text-red-300'>Suspended: {seller.suspendReason}</p> : null}

            <section className={`${box} space-y-3 p-4`}>
              <h3 className='font-semibold'>Commission on product sales</h3>
              <p className='text-xs text-slate-400'>
                Leave empty to use the global product rate (Financial → Settings). A product&apos;s own rate, set when it is
                approved, still comes first.
              </p>
              <div className='flex gap-2'>
                <input
                  className={inputCls}
                  type='number'
                  min='0'
                  max='100'
                  step='0.01'
                  value={rate}
                  onChange={e => setRate(e.target.value)}
                  placeholder='Global rate'
                  aria-label='Seller commission percent'
                />
                <button type='button' disabled={busy} onClick={() => void saveRate()} className='rounded-lg bg-slate-700 px-4 text-sm font-semibold hover:bg-slate-600 disabled:opacity-50'>
                  Save
                </button>
              </div>
            </section>

            <section className={`${box} space-y-3 p-4`}>
              <h3 className='font-semibold'>Decision</h3>
              <textarea
                className={`${inputCls} min-h-20`}
                value={note}
                maxLength={1000}
                onChange={e => setNote(e.target.value)}
                placeholder='Note to the seller (needed to reject or suspend)'
                aria-label='Note to the seller'
              />
              <div className='flex flex-wrap gap-2'>
                {seller.status === "PENDING" ? (
                  <>
                    <button type='button' disabled={busy} onClick={() => void act("APPROVE")} className='rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold disabled:opacity-50'>
                      Approve shop
                    </button>
                    <button type='button' disabled={busy} onClick={() => void act("REJECT")} className='rounded-lg border border-red-700 px-4 py-2 text-sm font-semibold text-red-300 disabled:opacity-50'>
                      Reject
                    </button>
                  </>
                ) : null}
                {seller.status === "APPROVED" && !seller.suspended ? (
                  <button type='button' disabled={busy} onClick={() => void act("SUSPEND")} className='rounded-lg border border-red-700 px-4 py-2 text-sm font-semibold text-red-300 disabled:opacity-50'>
                    Suspend shop
                  </button>
                ) : null}
                {seller.suspended ? (
                  <button type='button' disabled={busy} onClick={() => void act("UNSUSPEND")} className='rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold disabled:opacity-50'>
                    Restore shop
                  </button>
                ) : null}
              </div>
              <p className='text-xs text-slate-500'>
                Suspending hides the shop&apos;s products, combos and coupons and stops its payout requests until restored.
              </p>
            </section>
          </div>
        )}
      </aside>
    </div>
  );
}
