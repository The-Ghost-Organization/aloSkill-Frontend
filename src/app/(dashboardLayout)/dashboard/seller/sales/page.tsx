"use client";

import { apiClient } from "@/lib/api/client";
import { taka, type SaleLine } from "@/lib/seller/types";
import { useCallback, useEffect, useState } from "react";

type SalesPage = {
  items: SaleLine[];
  pagination: { page: number; limit: number; total: number; hasMore: boolean };
};

const FILTERS: [string, string][] = [
  ["all", "All"],
  ["open", "In progress"],
  ["delivered", "Delivered"],
  ["pending", "Awaiting payment"],
  ["cancelled", "Cancelled or returned"],
];

const EARNING: Record<SaleLine["earningStatus"], { text: string; cls: string }> = {
  NOT_YET: { text: "After delivery", cls: "bg-slate-100 text-slate-600" },
  PENDING: { text: "Holding period", cls: "bg-sky-50 text-sky-700" },
  AVAILABLE: { text: "Available", cls: "bg-emerald-50 text-emerald-700" },
  REFUNDED: { text: "Refunded", cls: "bg-red-50 text-red-700" },
};

const when = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
const words = (status: string) => status.charAt(0) + status.slice(1).toLowerCase().replaceAll("_", " ");

export default function SellerSalesPage() {
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<SalesPage | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setData(null);
    const r = await apiClient.get<SalesPage>(`/seller/me/sales?status=${status}&page=${page}`);
    if (r.success && r.data) {
      setData(r.data);
      setError("");
    } else setError(r.message || "Your sales could not be loaded.");
  }, [status, page]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className='space-y-4 pb-8'>
      <p className='text-sm text-slate-500'>
        Every order with your products. Aloskill packs and delivers them, so buyers&apos; contact details are not shown.
        Your earning is the line price minus Aloskill&apos;s commission and any coupon you gave.
      </p>
      <div className='flex flex-wrap gap-2'>
        {FILTERS.map(([value, label]) => (
          <button
            key={value}
            type='button'
            onClick={() => {
              setStatus(value);
              setPage(1);
            }}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${
              status === value ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {error ? <p className='rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700'>{error}</p> : null}
      <div className='overflow-x-auto rounded-2xl border border-slate-200 bg-white'>
        {!data && !error ? <p className='p-8 text-center text-sm text-slate-500'>Loading sales…</p> : null}
        {data && data.items.length === 0 ? <p className='p-8 text-center text-sm text-slate-500'>No sales here yet.</p> : null}
        {data && data.items.length ? (
          <table className='w-full min-w-[880px] text-left text-sm'>
            <thead className='border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500'>
              <tr>
                <th className='px-4 py-3 font-medium'>Order</th>
                <th className='px-3 py-3 font-medium'>Product</th>
                <th className='px-3 py-3 font-medium'>Qty</th>
                <th className='px-3 py-3 font-medium'>Sale</th>
                <th className='px-3 py-3 font-medium'>Your earning</th>
                <th className='px-3 py-3 font-medium'>Delivery</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map(s => (
                <tr key={s.id} className='border-b border-slate-100 align-top last:border-0'>
                  <td className='px-4 py-3'>
                    <p className='font-mono font-semibold text-slate-900'>#{s.orderNumber}</p>
                    <p className='text-xs text-slate-500'>
                      {when(s.orderedAt)}
                      {s.cashOnDelivery ? " · Cash on delivery" : ""}
                    </p>
                  </td>
                  <td className='px-3 py-3'>
                    <p className='text-slate-900'>{s.product.title}</p>
                    {s.inCombo ? <p className='text-xs text-orange-600'>Sold in a combo</p> : null}
                  </td>
                  <td className='px-3 py-3 text-slate-700'>{s.quantity}</td>
                  <td className='px-3 py-3'>
                    <p className='text-slate-900'>{taka(s.lineTotal)}</p>
                    {s.couponDiscount ? <p className='text-xs text-slate-500'>−{taka(s.couponDiscount)} coupon</p> : null}
                  </td>
                  <td className='px-3 py-3'>
                    <p className='font-semibold text-slate-900'>{s.earning === null ? "—" : taka(s.earning)}</p>
                    <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${EARNING[s.earningStatus].cls}`}>
                      {EARNING[s.earningStatus].text}
                    </span>
                    {s.earningStatus === "PENDING" && s.availableAt ? (
                      <p className='mt-0.5 text-[11px] text-slate-500'>from {when(s.availableAt)}</p>
                    ) : null}
                  </td>
                  <td className='px-3 py-3'>
                    <p className='text-slate-700'>{words(s.orderStatus)}</p>
                    {s.courierName ? (
                      <p className='text-xs text-slate-500'>
                        {s.courierName}
                        {s.trackingNumber ? ` · ${s.trackingNumber}` : ""}
                      </p>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        {data && data.pagination.total > data.pagination.limit ? (
          <div className='flex items-center justify-between px-4 py-3 text-xs text-slate-500'>
            <span>
              Page {data.pagination.page} of {Math.ceil(data.pagination.total / data.pagination.limit)}
            </span>
            <span className='flex gap-2'>
              <button type='button' disabled={page <= 1} onClick={() => setPage(p => p - 1)} className='rounded border border-slate-200 px-2 py-1 disabled:opacity-40'>
                Previous
              </button>
              <button type='button' disabled={!data.pagination.hasMore} onClick={() => setPage(p => p + 1)} className='rounded border border-slate-200 px-2 py-1 disabled:opacity-40'>
                Next
              </button>
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
