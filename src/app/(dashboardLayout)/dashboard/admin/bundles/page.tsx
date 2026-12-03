"use client";

import { Ban, CheckCircle2, ExternalLink, Search } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { apiClient } from "@/lib/api/client";
import type { BundleView } from "@/lib/bundle/types";
import {
  buttonClass,
  cardClass,
  EmptyRow,
  FilterSelect,
  formatDateTime,
  formatMoney,
  inputClass,
  Notice,
  Pager,
  type Pagination,
  toQuery,
  useDebounced,
} from "../AdminUi";
import { SectionHeader } from "../Components";

type Status = "all" | "active" | "inactive" | "disabled";
const STATUS_OPTIONS = [
  ["all", "All"],
  ["active", "Live"],
  ["inactive", "Paused by instructor"],
  ["disabled", "Turned off by admin"],
] as const;

const stateOf = (b: BundleView) =>
  b.disabledByAdmin
    ? { text: "Turned off", cls: "bg-red-500/10 text-red-400" }
    : !b.isActive
      ? { text: "Paused", cls: "bg-slate-500/10 text-slate-400" }
      : !b.available
        ? { text: "Item unavailable", cls: "bg-amber-500/10 text-amber-400" }
        : { text: "Live", cls: "bg-emerald-500/10 text-emerald-400" };

export default function AdminBundlesPage() {
  const [status, setStatus] = useState<Status>("all");
  const [search, setSearch] = useState("");
  const debounced = useDebounced(search);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<BundleView[] | null>(null);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [disabling, setDisabling] = useState<BundleView | null>(null);
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    const r = await apiClient.get<{ items: BundleView[]; pagination: Pagination }>(
      `/bundle/admin${toQuery({ status, search: debounced, page, limit: 20 })}`,
    );
    if (r.success && r.data) {
      setRows(r.data.items);
      setPagination(r.data.pagination);
      setError(null);
    } else setError(r.message ?? "Could not load bundles.");
  }, [status, debounced, page]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => setPage(1), [status, debounced]);

  const setState = async (bundle: BundleView, action: "disable" | "enable", why?: string) => {
    setBusy(bundle.id);
    const r = await apiClient.patch(`/bundle/admin/${bundle.id}`, { action, ...(why ? { reason: why } : {}) });
    setBusy(null);
    if (!r.success) {
      setError(r.message ?? "Could not update the bundle.");
      return;
    }
    setNotice(action === "disable" ? `${bundle.title} is turned off.` : `${bundle.title} can be sold again.`);
    setDisabling(null);
    setReason("");
    void load();
  };

  return (
    <div className='animate-[pageEnter_0.3s_ease-out]'>
      <SectionHeader title='Bundles' sub='Instructor offers of several courses and e-books for one price.' />
      <p className='mb-4 text-sm text-slate-400'>
        Instructors set bundle prices themselves, and earnings and commission follow the bundle price. You can turn off a
        bundle that breaks the rules; the instructor sees your reason and cannot turn it back on.
      </p>

      {notice && <Notice tone='success'>{notice}</Notice>}
      {error && <Notice tone='error'>{error}</Notice>}

      <div className={`${cardClass} mb-4 flex flex-wrap items-end gap-3 p-4`}>
        <label className='flex min-w-[220px] flex-1 flex-col gap-1'>
          <span className='font-mono text-[10px] uppercase tracking-widest text-slate-500'>Search</span>
          <span className='relative'>
            <Search size={14} className='absolute left-3 top-1/2 -translate-y-1/2 text-slate-500' />
            <input
              className={`${inputClass} w-full pl-8`}
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder='Bundle title'
            />
          </span>
        </label>
        <FilterSelect label='Status' value={status} options={STATUS_OPTIONS} onChange={setStatus} />
      </div>

      <div className={`${cardClass} overflow-x-auto`}>
        {!rows && !error && <EmptyRow>Loading bundles…</EmptyRow>}
        {rows?.length === 0 && <EmptyRow>No bundles match.</EmptyRow>}
        {rows && rows.length > 0 && (
          <table className='w-full min-w-[820px] text-left text-sm'>
            <thead className='border-b border-slate-800 font-mono text-[10px] uppercase tracking-widest text-slate-500'>
              <tr>
                <th className='px-5 py-3 font-medium'>Bundle</th>
                <th className='px-3 py-3 font-medium'>Instructor</th>
                <th className='px-3 py-3 font-medium'>Price</th>
                <th className='px-3 py-3 font-medium'>Sales</th>
                <th className='px-3 py-3 font-medium'>Status</th>
                <th className='px-5 py-3' />
              </tr>
            </thead>
            <tbody>
              {rows.map(b => {
                const state = stateOf(b);
                return (
                  <tr key={b.id} className='border-b border-slate-800/70 last:border-0 align-top'>
                    <td className='px-5 py-3'>
                      <div className='font-semibold text-slate-100'>{b.title}</div>
                      <div className='text-xs text-slate-500'>
                        {b.items.length} items · created {formatDateTime(b.createdAt)}
                      </div>
                      {b.disabledReason && <div className='mt-1 text-xs text-red-400'>Reason: {b.disabledReason}</div>}
                    </td>
                    <td className='px-3 py-3 text-slate-300'>{b.instructorName ?? "—"}</td>
                    <td className='px-3 py-3 text-slate-100'>
                      {formatMoney(b.listPrice)}
                      <div className='text-xs text-slate-500'>normally {formatMoney(b.regularTotal)}</div>
                    </td>
                    <td className='px-3 py-3 text-slate-100'>{b.sales ?? 0}</td>
                    <td className='px-3 py-3'>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${state.cls}`}>{state.text}</span>
                    </td>
                    <td className='px-5 py-3'>
                      <div className='flex justify-end gap-2'>
                        {b.isActive && !b.disabledByAdmin && b.available && (
                          <Link href={`/bundles/${b.slug}`} target='_blank' className={buttonClass.ghost}>
                            <ExternalLink size={13} /> View
                          </Link>
                        )}
                        {b.disabledByAdmin ? (
                          <button
                            type='button'
                            disabled={busy === b.id}
                            onClick={() => void setState(b, "enable")}
                            className={buttonClass.success}
                          >
                            <CheckCircle2 size={13} /> Allow again
                          </button>
                        ) : (
                          <button type='button' onClick={() => setDisabling(b)} className={buttonClass.danger}>
                            <Ban size={13} /> Turn off
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <Pager pagination={pagination} onPage={setPage} />
      </div>

      {disabling && (
        <div className='fixed inset-0 z-100 flex items-center justify-center bg-black/60 p-4' onClick={() => setDisabling(null)}>
          <div
            role='dialog'
            aria-modal='true'
            aria-labelledby='disable-bundle-title'
            className='w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6'
            onClick={e => e.stopPropagation()}
          >
            <h2 id='disable-bundle-title' className='text-lg font-bold text-slate-100'>
              Turn off {disabling.title}?
            </h2>
            <p className='mt-1 text-sm text-slate-400'>Buyers can no longer buy it. Past orders are not affected.</p>
            <label className='mt-4 block'>
              <span className='mb-1 block text-xs font-semibold text-slate-400'>Reason shown to the instructor</span>
              <textarea
                className={`${inputClass} min-h-24 w-full`}
                value={reason}
                maxLength={500}
                onChange={e => setReason(e.target.value)}
              />
            </label>
            <div className='mt-4 flex justify-end gap-2'>
              <button type='button' onClick={() => setDisabling(null)} className={buttonClass.ghost}>
                Cancel
              </button>
              <button
                type='button'
                disabled={reason.trim().length < 3 || busy === disabling.id}
                onClick={() => void setState(disabling, "disable", reason.trim())}
                className={buttonClass.danger}
              >
                Turn off
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
