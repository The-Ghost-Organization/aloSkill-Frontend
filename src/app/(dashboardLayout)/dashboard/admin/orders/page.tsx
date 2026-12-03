"use client";

import { RefreshCw, Search, Truck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiClient } from "@/lib/api/client";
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
  StatTile,
  toQuery,
  useDebounced,
} from "../AdminUi";
import { Badge, SectionHeader, SlidePanel } from "../Components";
import CourierPanel from "./CourierPanel";

type OrderItem = {
  id: string;
  quantity: number;
  format: "PHYSICAL" | "DIGITAL";
  price: number;
  status: string;
  book: { id: string; title: string } | null;
  product: { id: string; title: string } | null;
  course: { id: string; title: string } | null;
};
type AdminOrder = {
  id: string;
  totalAmount: number;
  shippingCost: number;
  currency: string;
  status: string;
  provider: string | null;
  paymentMethod: string | null;
  courierTrackingCode: string | null;
  courierConsignmentId: string | null;
  courierStatus: string | null;
  courierStatusUpdatedAt: string | null;
  courierLastError: string | null;
  courierName?: string | null;
  preferredCourier?: string | null;
  createdAt: string;
  shippingAddress: { fullName: string; addressLine: string; city: string; postalCode: string; phone: string } | null;
  user: { id: string; email: string; name: string };
  orderItems: OrderItem[];
  isPhysical: boolean;
  canSendToCourier: boolean;
  paymentTransactions?: { id: string; provider: string; status: string; amount: number; providerTransactionId: string | null; createdAt: string }[];
};
type OrderList = { items: AdminOrder[]; summary: { needsDispatch: number; courierFailed: number }; pagination: Pagination };

const STATUS_OPTIONS = [
  ["ALL", "All statuses"],
  ["PAID", "Paid"],
  ["PENDING", "Pending payment"],
  ["CONFIRMED", "Confirmed"],
  ["PROCESSING", "Processing"],
  ["SHIPPED", "Shipped"],
  ["OUT_FOR_DELIVERY", "Out for delivery"],
  ["DELIVERED", "Delivered"],
  ["FAILED", "Failed"],
  ["CANCELLED", "Cancelled"],
  ["REFUNDED", "Refunded"],
] as const;
const KIND_OPTIONS = [
  ["all", "All items"],
  ["physical", "Has physical items"],
  ["digital", "Digital only"],
] as const;
const COURIER_OPTIONS = [
  ["all", "Any courier state"],
  ["needs_dispatch", "Needs dispatch"],
  ["failed", "Courier failed"],
  ["dispatched", "Dispatched"],
] as const;
const MANUAL_STATUSES = [
  ["PROCESSING", "Processing"],
  ["SHIPPED", "Shipped"],
  ["OUT_FOR_DELIVERY", "Out for delivery"],
  ["DELIVERED", "Delivered"],
] as const;

const statusVariant = (status: string): string =>
  ({
    PAID: "green",
    DELIVERED: "green",
    CONFIRMED: "blue",
    PROCESSING: "blue",
    SHIPPED: "purple",
    OUT_FOR_DELIVERY: "purple",
    PENDING: "gold",
    FAILED: "red",
    CANCELLED: "red",
    REFUNDED: "gray",
  })[status] ?? "gray";

const label = (value: string) => value.toLowerCase().replaceAll("_", " ");
const COURIER_LABELS: Record<string, string> = { STEADFAST: "Steadfast", PATHAO: "Pathao", REDX: "RedX" };
const courierLabel = (value: string) => COURIER_LABELS[value] ?? value;
const itemTitle = (item: OrderItem) => item.course?.title ?? item.book?.title ?? item.product?.title ?? "Item";

function OrderDetail({ orderId, onClose, onChanged }: { orderId: string; onClose: () => void; onChanged: () => void }) {
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [nextStatus, setNextStatus] = useState<(typeof MANUAL_STATUSES)[number][0]>("PROCESSING");

  const load = useCallback(async () => {
    const r = await apiClient.get<AdminOrder>(`/order/admin/orders/${orderId}`);
    if (r.success && r.data) setOrder(r.data);
    else setNotice({ tone: "error", text: r.message ?? "Could not load the order." });
  }, [orderId]);
  useEffect(() => {
    void load();
  }, [load]);

  const run = async (request: () => Promise<{ success: boolean; message?: string; data?: unknown }>, success: string) => {
    setBusy(true);
    setNotice(null);
    const r = await request();
    setBusy(false);
    const data = r.data as { courierSubmitted?: boolean; error?: string | null } | undefined;
    if (!r.success || data?.courierSubmitted === false) {
      setNotice({ tone: "error", text: data?.error ?? r.message ?? "The action failed." });
    } else {
      setNotice({ tone: "success", text: success });
    }
    void load();
    onChanged();
  };

  return (
    <SlidePanel title={`Order #${orderId.slice(0, 8)}`} onClose={onClose}>
      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
      {!order ? (
        <p className='text-sm text-slate-400'>Loading…</p>
      ) : (
        <div className='space-y-5 text-sm'>
          <div className='flex flex-wrap items-center gap-2'>
            <Badge variant={statusVariant(order.status)}>{label(order.status)}</Badge>
            <span className='text-slate-400'>{formatDateTime(order.createdAt)}</span>
          </div>
          <section>
            <h3 className='mb-1 font-mono text-[10px] uppercase tracking-widest text-slate-500'>Buyer</h3>
            <p className='text-slate-100'>{order.user.name}</p>
            <p className='text-slate-400'>{order.user.email}</p>
          </section>
          {order.shippingAddress && (
            <section>
              <h3 className='mb-1 font-mono text-[10px] uppercase tracking-widest text-slate-500'>Ship to</h3>
              <p className='text-slate-100'>{order.shippingAddress.fullName}</p>
              <p className='text-slate-400'>
                {order.shippingAddress.addressLine}, {order.shippingAddress.city} {order.shippingAddress.postalCode}
              </p>
              <p className='text-slate-400'>{order.shippingAddress.phone}</p>
            </section>
          )}
          <section>
            <h3 className='mb-2 font-mono text-[10px] uppercase tracking-widest text-slate-500'>Items</h3>
            <ul className='divide-y divide-slate-800 rounded-lg border border-slate-800'>
              {order.orderItems.map(item => (
                <li key={item.id} className='flex items-start justify-between gap-3 px-3 py-2'>
                  <span className='min-w-0'>
                    <span className='block truncate text-slate-100'>{itemTitle(item)}</span>
                    <span className='text-xs text-slate-500'>
                      {item.format === "PHYSICAL" ? "Physical" : "Digital"} · ×{item.quantity} · {label(item.status)}
                    </span>
                  </span>
                  <span className='shrink-0 text-slate-200'>{formatMoney(item.price * item.quantity, order.currency)}</span>
                </li>
              ))}
            </ul>
            <div className='mt-2 flex justify-between text-slate-400'>
              <span>Shipping</span>
              <span>{formatMoney(order.shippingCost, order.currency)}</span>
            </div>
            <div className='flex justify-between font-semibold text-slate-100'>
              <span>Total</span>
              <span>{formatMoney(order.totalAmount, order.currency)}</span>
            </div>
            <p className='mt-1 text-xs text-slate-500'>
              {order.paymentMethod ? label(order.paymentMethod) : "No payment needed"}
              {order.provider ? ` via ${order.provider}` : ""}
            </p>
          </section>

          {order.isPhysical && (
            <section className='rounded-xl border border-slate-800 bg-slate-950 p-4'>
              <h3 className='mb-2 font-mono text-[10px] uppercase tracking-widest text-slate-500'>Courier</h3>
              {order.preferredCourier && (
                <p className='mb-1 text-xs text-slate-400'>Buyer chose {courierLabel(order.preferredCourier)}</p>
              )}
              {order.courierTrackingCode ? (
                <>
                  {order.courierName && <p className='text-slate-300'>Sent with {courierLabel(order.courierName)}</p>}
                  <p className='text-slate-100'>
                    Tracking code <span className='font-mono'>{order.courierTrackingCode}</span>
                  </p>
                  <p className='text-slate-400'>
                    Status: {order.courierStatus ? label(order.courierStatus) : "unknown"}
                    {order.courierStatusUpdatedAt ? ` · updated ${formatDateTime(order.courierStatusUpdatedAt)}` : ""}
                  </p>
                </>
              ) : (
                <p className='text-slate-400'>Not sent to the courier yet.</p>
              )}
              {order.courierLastError && <p className='mt-2 text-xs text-red-400'>Last error: {order.courierLastError}</p>}
              <div className='mt-3 flex flex-wrap gap-2'>
                {order.canSendToCourier && (
                  <button
                    type='button'
                    className={buttonClass.primary}
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () => apiClient.post(`/order/admin/orders/${order.id}/send-to-courier`, {}),
                        "Sent to the courier."
                      )
                    }
                  >
                    <Truck size={13} /> {order.courierLastError ? "Retry courier" : "Send to courier"}
                  </button>
                )}
                {order.courierTrackingCode && (
                  <button
                    type='button'
                    className={buttonClass.ghost}
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () => apiClient.post(`/order/admin/orders/${order.id}/refresh-tracking`, {}),
                        "Tracking refreshed."
                      )
                    }
                  >
                    <RefreshCw size={12} /> Refresh tracking
                  </button>
                )}
              </div>
            </section>
          )}

          {order.isPhysical && !["PENDING", "FAILED", "CANCELLED", "REFUNDED"].includes(order.status) && (
            <section>
              <h3 className='mb-2 font-mono text-[10px] uppercase tracking-widest text-slate-500'>Update status manually</h3>
              <div className='flex flex-wrap items-center gap-2'>
                <select
                  value={nextStatus}
                  onChange={e => setNextStatus(e.target.value as typeof nextStatus)}
                  className={`${inputClass} cursor-pointer`}
                >
                  {MANUAL_STATUSES.map(([v, text]) => (
                    <option key={v} value={v} className='bg-slate-900'>
                      {text}
                    </option>
                  ))}
                </select>
                <button
                  type='button'
                  className={buttonClass.ghost}
                  disabled={busy || nextStatus === order.status}
                  onClick={() =>
                    void run(
                      () => apiClient.patch(`/order/admin/orders/${order.id}/status`, { status: nextStatus }),
                      "Status updated and the buyer was notified."
                    )
                  }
                >
                  Save status
                </button>
              </div>
              <p className='mt-1.5 text-xs text-slate-500'>
                For cancellations and refunds use Financial → Refunds so payments and stock stay correct.
              </p>
            </section>
          )}

          {order.paymentTransactions && order.paymentTransactions.length > 0 && (
            <section>
              <h3 className='mb-2 font-mono text-[10px] uppercase tracking-widest text-slate-500'>Payments</h3>
              <ul className='space-y-1 text-xs text-slate-400'>
                {order.paymentTransactions.map(t => (
                  <li key={t.id}>
                    {formatDateTime(t.createdAt)} · {t.provider} · {label(t.status)} · {formatMoney(t.amount, order.currency)}
                    {t.providerTransactionId ? ` · ${t.providerTransactionId}` : ""}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </SlidePanel>
  );
}

export default function OrdersPage() {
  const [status, setStatus] = useState<(typeof STATUS_OPTIONS)[number][0]>("ALL");
  const [kind, setKind] = useState<(typeof KIND_OPTIONS)[number][0]>("all");
  const [courier, setCourier] = useState<(typeof COURIER_OPTIONS)[number][0]>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<OrderList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const q = useDebounced(search);

  const load = useCallback(async () => {
    const r = await apiClient.get<OrderList>(`/order/admin/orders${toQuery({ status, kind, courier, search: q, page, limit: 20 })}`);
    if (r.success && r.data) {
      setData(r.data);
      setError(null);
    } else setError(r.message ?? "Could not load orders.");
  }, [status, kind, courier, q, page]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => setPage(1), [status, kind, courier, q]);

  return (
    <div className='animate-[pageEnter_0.3s_ease-out]'>
      <SectionHeader title='Orders' sub='Every purchase, with courier dispatch for physical books and products.' />
      <CourierPanel />
      <div className='mb-6 grid grid-cols-2 gap-3.5 xl:grid-cols-3'>
        <button type='button' className='text-left' onClick={() => setCourier("needs_dispatch")}>
          <StatTile label='Paid, waiting for dispatch' value={data ? data.summary.needsDispatch : "…"} tone='text-orange-400' />
        </button>
        <button type='button' className='text-left' onClick={() => setCourier("failed")}>
          <StatTile label='Courier errors' value={data ? data.summary.courierFailed : "…"} tone='text-red-400' />
        </button>
        <StatTile label='Orders in this view' value={data ? data.pagination.total.toLocaleString() : "…"} />
      </div>
      {error && <Notice tone='error'>{error}</Notice>}
      <div className='mb-4 flex flex-wrap items-end gap-3'>
        <label className='flex min-w-[220px] flex-1 flex-col gap-1'>
          <span className='font-mono text-[10px] uppercase tracking-widest text-slate-500'>Search</span>
          <span className='relative'>
            <Search size={14} className='pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500' />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder='Order id, email, name, phone or tracking code'
              className={`${inputClass} w-full pl-8`}
            />
          </span>
        </label>
        <FilterSelect label='Status' value={status} options={STATUS_OPTIONS} onChange={setStatus} />
        <FilterSelect label='Items' value={kind} options={KIND_OPTIONS} onChange={setKind} />
        <FilterSelect label='Courier' value={courier} options={COURIER_OPTIONS} onChange={setCourier} />
      </div>
      <div className={cardClass}>
        <div className='relative overflow-x-auto'>
          {!data && !error && <EmptyRow>Loading orders…</EmptyRow>}
          {data && data.items.length === 0 && <EmptyRow>No orders match these filters.</EmptyRow>}
          {data && data.items.length > 0 && (
            <table className='w-full min-w-[820px] text-left text-sm'>
              <thead className='border-b border-slate-800 font-mono text-[10px] uppercase tracking-widest text-slate-500'>
                <tr>
                  <th className='px-5 py-3 font-medium'>Order</th>
                  <th className='px-3 py-3 font-medium'>Buyer</th>
                  <th className='px-3 py-3 font-medium'>Items</th>
                  <th className='px-3 py-3 font-medium'>Total</th>
                  <th className='px-3 py-3 font-medium'>Status</th>
                  <th className='px-5 py-3 font-medium'>Courier</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map(o => (
                  <tr
                    key={o.id}
                    onClick={() => setOpenId(o.id)}
                    className='cursor-pointer border-b border-slate-800/70 transition-colors last:border-0 hover:bg-slate-800/40'
                  >
                    <td className='px-5 py-3'>
                      <div className='font-mono text-slate-100'>#{o.id.slice(0, 8)}</div>
                      <div className='text-xs text-slate-500'>{formatDateTime(o.createdAt)}</div>
                    </td>
                    <td className='px-3 py-3'>
                      <div className='text-slate-100'>{o.user.name}</div>
                      <div className='text-xs text-slate-500'>{o.user.email}</div>
                    </td>
                    <td className='max-w-[220px] px-3 py-3 text-slate-300'>
                      <div className='truncate'>{o.orderItems.map(itemTitle).join(", ")}</div>
                      <div className='text-xs text-slate-500'>{o.isPhysical ? "Includes physical items" : "Digital"}</div>
                    </td>
                    <td className='px-3 py-3 text-slate-100'>{formatMoney(o.totalAmount, o.currency)}</td>
                    <td className='px-3 py-3'>
                      <Badge variant={statusVariant(o.status)}>{label(o.status)}</Badge>
                    </td>
                    <td className='px-5 py-3 text-xs'>
                      {!o.isPhysical ? (
                        <span className='text-slate-600'>—</span>
                      ) : o.courierTrackingCode ? (
                        <span className='text-slate-300'>{o.courierStatus ? label(o.courierStatus) : "sent"}</span>
                      ) : o.courierLastError ? (
                        <span className='text-red-400'>Failed, retry</span>
                      ) : o.canSendToCourier ? (
                        <span className='text-orange-400'>Ready to send</span>
                      ) : (
                        <span className='text-slate-500'>Not ready</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <Pager pagination={data?.pagination ?? null} onPage={setPage} />
        </div>
      </div>
      {openId && <OrderDetail orderId={openId} onClose={() => setOpenId(null)} onChanged={() => void load()} />}
    </div>
  );
}
