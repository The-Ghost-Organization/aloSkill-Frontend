"use client";

import { CheckCircle2, RefreshCw, Search, Truck } from "lucide-react";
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
  deliveryCourierName: string | null;
  deliveryTrackingNumber: string | null;
  createdAt: string;
  shippingAddress: {
    fullName: string;
    addressLine: string;
    city: string;
    postalCode: string;
    phone: string;
  } | null;
  user: { id: string; email: string; name: string };
  orderItems: OrderItem[];
  isPhysical: boolean;
  awaitingConfirmation: boolean;
  /** Steps the server allows from the current status. */
  allowedStatuses: string[];
  /** False once the order is closed (cancelled, returned, refunded, failed) or unpaid online. */
  canUpdateDelivery: boolean;
  canSendToCourier: boolean;
  statusEvents?: StatusEvent[];
  paymentTransactions?: {
    id: string;
    provider: string;
    status: string;
    amount: number;
    providerTransactionId: string | null;
    createdAt: string;
  }[];
};
type StatusEvent = {
  id: string;
  status: string;
  note: string | null;
  noteVisibleToBuyer: boolean;
  courierName: string | null;
  trackingNumber: string | null;
  createdAt: string;
  createdBy: string;
};
type OrderList = {
  items: AdminOrder[];
  summary: { toConfirm: number; inDelivery: number; courierFailed: number };
  pagination: Pagination;
};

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
  ["RETURNED", "Returned"],
] as const;
const QUEUE_OPTIONS = [
  ["all", "All orders"],
  ["to_confirm", "New, to confirm"],
  ["in_delivery", "In delivery"],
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
/** Delivery steps an admin can pick, in order. */
const DELIVERY_STEPS: Record<string, string> = {
  CONFIRMED: "Confirmed",
  PROCESSING: "Processing / packing",
  SHIPPED: "Shipped (handed to courier)",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  RETURNED: "Returned",
};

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
    RETURNED: "gray",
  })[status] ?? "gray";

const label = (value: string) => value.toLowerCase().replaceAll("_", " ");
const COURIER_LABELS: Record<string, string> = {
  STEADFAST: "Steadfast",
  PATHAO: "Pathao",
  REDX: "RedX",
  PAPERFLY: "Paperfly",
};
const courierLabel = (value: string) => COURIER_LABELS[value] ?? value;
const itemTitle = (item: OrderItem) =>
  item.course?.title ?? item.book?.title ?? item.product?.title ?? "Item";

function OrderDetail({
  orderId,
  onClose,
  onChanged,
}: {
  orderId: string;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [nextStatus, setNextStatus] = useState("");
  const [courierName, setCourierName] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [note, setNote] = useState("");
  const [noteVisible, setNoteVisible] = useState(true);

  const load = useCallback(async () => {
    const r = await apiClient.get<AdminOrder>(`/order/admin/orders/${orderId}`);
    if (r.success && r.data) {
      setOrder(r.data);
      setNextStatus(r.data.status);
      setCourierName(r.data.deliveryCourierName ?? "");
      setTrackingNumber(r.data.deliveryTrackingNumber ?? "");
      setNote("");
    } else setNotice({ tone: "error", text: r.message ?? "Could not load the order." });
  }, [orderId]);

  const saveDelivery = (status: string, success: string) =>
    run(
      () =>
        apiClient.patch(`/order/admin/orders/${orderId}/status`, {
          status,
          courierName: courierName.trim(),
          trackingNumber: trackingNumber.trim(),
          ...(note.trim() ? { note: note.trim(), noteVisibleToBuyer: noteVisible } : {}),
        }),
      success
    );
  useEffect(() => {
    void load();
  }, [load]);

  const run = async (
    request: () => Promise<{ success: boolean; message?: string; data?: unknown }>,
    success: string
  ) => {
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
    <SlidePanel
      title={`Order #${orderId.slice(0, 8)}`}
      onClose={onClose}
    >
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
            <h3 className='mb-1 font-mono text-[10px] uppercase tracking-widest text-slate-500'>
              Buyer
            </h3>
            <p className='text-slate-100'>{order.user.name}</p>
            <p className='text-slate-400'>{order.user.email}</p>
          </section>
          {order.shippingAddress && (
            <section>
              <h3 className='mb-1 font-mono text-[10px] uppercase tracking-widest text-slate-500'>
                Ship to
              </h3>
              <p className='text-slate-100'>{order.shippingAddress.fullName}</p>
              <p className='text-slate-400'>
                {order.shippingAddress.addressLine}, {order.shippingAddress.city}{" "}
                {order.shippingAddress.postalCode}
              </p>
              <p className='text-slate-400'>{order.shippingAddress.phone}</p>
            </section>
          )}
          <section>
            <h3 className='mb-2 font-mono text-[10px] uppercase tracking-widest text-slate-500'>
              Items
            </h3>
            <ul className='divide-y divide-slate-800 rounded-lg border border-slate-800'>
              {order.orderItems.map(item => (
                <li
                  key={item.id}
                  className='flex items-start justify-between gap-3 px-3 py-2'
                >
                  <span className='min-w-0'>
                    <span className='block truncate text-slate-100'>{itemTitle(item)}</span>
                    <span className='text-xs text-slate-500'>
                      {item.format === "PHYSICAL" ? "Physical" : "Digital"} · ×{item.quantity} ·{" "}
                      {label(item.status)}
                    </span>
                  </span>
                  <span className='shrink-0 text-slate-200'>
                    {formatMoney(item.price * item.quantity, order.currency)}
                  </span>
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

          {order.isPhysical && order.awaitingConfirmation && (
            <section className='rounded-xl border border-orange-500/40 bg-orange-500/5 p-4'>
              <p className='text-slate-200'>
                New order. Check the items and address, then confirm it.
              </p>
              <button
                type='button'
                className={`${buttonClass.primary} mt-3`}
                disabled={busy}
                onClick={() =>
                  void saveDelivery("CONFIRMED", "Order confirmed and the buyer was notified.")
                }
              >
                <CheckCircle2 size={13} /> Confirm order
              </button>
            </section>
          )}

          {order.isPhysical && order.canUpdateDelivery && (
            <section className='rounded-xl border border-slate-800 bg-slate-950 p-4'>
              <h3 className='mb-3 font-mono text-[10px] uppercase tracking-widest text-slate-500'>
                Delivery
              </h3>
              <div className='grid gap-3'>
                <label className='flex flex-col gap-1'>
                  <span className='text-xs text-slate-400'>Status</span>
                  <select
                    value={nextStatus}
                    onChange={e => setNextStatus(e.target.value)}
                    className={`${inputClass} cursor-pointer`}
                  >
                    <option
                      value={order.status}
                      className='bg-slate-900'
                    >
                      {DELIVERY_STEPS[order.status] ?? label(order.status)} (current)
                    </option>
                    {Object.entries(DELIVERY_STEPS)
                      .filter(([value]) => order.allowedStatuses.includes(value))
                      .map(([value, text]) => (
                        <option
                          key={value}
                          value={value}
                          className='bg-slate-900'
                        >
                          {text}
                        </option>
                      ))}
                  </select>
                </label>
                <div className='grid gap-3 sm:grid-cols-2'>
                  <label className='flex flex-col gap-1'>
                    <span className='text-xs text-slate-400'>Courier name (optional)</span>
                    <input
                      value={courierName}
                      onChange={e => setCourierName(e.target.value)}
                      maxLength={80}
                      placeholder='e.g. Sundarban, Steadfast, own rider'
                      className={inputClass}
                    />
                  </label>
                  <label className='flex flex-col gap-1'>
                    <span className='text-xs text-slate-400'>Tracking number (optional)</span>
                    <input
                      value={trackingNumber}
                      onChange={e => setTrackingNumber(e.target.value)}
                      maxLength={120}
                      className={`${inputClass} font-mono`}
                    />
                  </label>
                </div>
                <label className='flex flex-col gap-1'>
                  <span className='text-xs text-slate-400'>Note (optional)</span>
                  <textarea
                    value={note}
                    onChange={e => setNote(e.target.value)}
                    maxLength={500}
                    rows={2}
                    placeholder='e.g. Packed, will hand over tomorrow morning'
                    className={inputClass}
                  />
                </label>
                <label className='flex items-center gap-2 text-xs text-slate-400'>
                  <input
                    type='checkbox'
                    checked={noteVisible}
                    onChange={e => setNoteVisible(e.target.checked)}
                  />
                  Show this note to the buyer
                </label>
                <div>
                  <button
                    type='button'
                    className={buttonClass.primary}
                    disabled={busy}
                    onClick={() =>
                      void saveDelivery(
                        nextStatus,
                        nextStatus === order.status
                          ? "Delivery details saved."
                          : "Status updated and the buyer was notified."
                      )
                    }
                  >
                    Save
                  </button>
                </div>
              </div>
              <p className='mt-2 text-xs text-slate-500'>
                Cancel is for Cash on Delivery and free orders before shipping, and puts the stock
                back. For orders paid online use Financial → Refunds. Mark a shipped parcel Returned
                when it comes back; that restocks it too.
              </p>
            </section>
          )}

          {order.isPhysical && order.statusEvents && (
            <section>
              <h3 className='mb-2 font-mono text-[10px] uppercase tracking-widest text-slate-500'>
                History
              </h3>
              <ol className='space-y-2 border-l border-slate-800 pl-3 text-xs'>
                <li className='text-slate-400'>
                  <span className='text-slate-200'>Order placed</span> ·{" "}
                  {formatDateTime(order.createdAt)}
                </li>
                {order.statusEvents.map(e => (
                  <li
                    key={e.id}
                    className='text-slate-400'
                  >
                    <span className='text-slate-200'>
                      {DELIVERY_STEPS[e.status] ?? label(e.status)}
                    </span>{" "}
                    · {formatDateTime(e.createdAt)} · {e.createdBy}
                    {(e.courierName || e.trackingNumber) && (
                      <span className='block'>
                        {[e.courierName, e.trackingNumber && `#${e.trackingNumber}`]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    )}
                    {e.note && (
                      <span className='block whitespace-pre-line text-slate-300'>
                        {e.note}
                        {!e.noteVisibleToBuyer && (
                          <span className='ml-1 text-amber-400'>(admins only)</span>
                        )}
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          )}

          {order.isPhysical && (
            <section className='rounded-xl border border-slate-800 bg-slate-950 p-4'>
              <h3 className='mb-2 font-mono text-[10px] uppercase tracking-widest text-slate-500'>
                Courier API (optional)
              </h3>
              {order.preferredCourier && (
                <p className='mb-1 text-xs text-slate-400'>
                  Buyer chose {courierLabel(order.preferredCourier)}
                </p>
              )}
              {order.courierTrackingCode ? (
                <>
                  {order.courierName && (
                    <p className='text-slate-300'>Sent with {courierLabel(order.courierName)}</p>
                  )}
                  <p className='text-slate-100'>
                    Tracking code <span className='font-mono'>{order.courierTrackingCode}</span>
                  </p>
                  <p className='text-slate-400'>
                    Status: {order.courierStatus ? label(order.courierStatus) : "unknown"}
                    {order.courierStatusUpdatedAt
                      ? ` · updated ${formatDateTime(order.courierStatusUpdatedAt)}`
                      : ""}
                  </p>
                </>
              ) : (
                <p className='text-slate-400'>
                  Not booked through a courier API. Use this only if you want Aloskill to book the
                  parcel for you.
                </p>
              )}
              {order.courierLastError && (
                <p className='mt-2 text-xs text-red-400'>Last error: {order.courierLastError}</p>
              )}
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
                    <Truck size={13} />{" "}
                    {order.courierLastError ? "Retry courier" : "Send to courier"}
                  </button>
                )}
                {order.courierTrackingCode && (
                  <button
                    type='button'
                    className={buttonClass.ghost}
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () =>
                          apiClient.post(`/order/admin/orders/${order.id}/refresh-tracking`, {}),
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

          {order.paymentTransactions && order.paymentTransactions.length > 0 && (
            <section>
              <h3 className='mb-2 font-mono text-[10px] uppercase tracking-widest text-slate-500'>
                Payments
              </h3>
              <ul className='space-y-1 text-xs text-slate-400'>
                {order.paymentTransactions.map(t => (
                  <li key={t.id}>
                    {formatDateTime(t.createdAt)} · {t.provider} · {label(t.status)} ·{" "}
                    {formatMoney(t.amount, order.currency)}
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
  const [queue, setQueue] = useState<(typeof QUEUE_OPTIONS)[number][0]>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<OrderList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const q = useDebounced(search);

  const load = useCallback(async () => {
    const r = await apiClient.get<OrderList>(
      `/order/admin/orders${toQuery({ status, kind, courier, queue, search: q, page, limit: 20 })}`
    );
    if (r.success && r.data) {
      setData(r.data);
      setError(null);
    } else setError(r.message ?? "Could not load orders.");
  }, [status, kind, courier, queue, q, page]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => setPage(1), [status, kind, courier, queue, q]);

  return (
    <div className='animate-[pageEnter_0.3s_ease-out]'>
      <SectionHeader
        title='Orders'
        sub='Every purchase. Confirm new physical orders, then move them through each delivery step.'
      />
      <div className='mb-6 grid grid-cols-2 gap-3.5 xl:grid-cols-4'>
        <button
          type='button'
          className='text-left'
          onClick={() => setQueue("to_confirm")}
        >
          <StatTile
            label='New, to confirm'
            value={data ? data.summary.toConfirm : "…"}
            tone='text-orange-400'
          />
        </button>
        <button
          type='button'
          className='text-left'
          onClick={() => setQueue("in_delivery")}
        >
          <StatTile
            label='In delivery'
            value={data ? data.summary.inDelivery : "…"}
            tone='text-blue-400'
          />
        </button>
        <button
          type='button'
          className='text-left'
          onClick={() => setCourier("failed")}
        >
          <StatTile
            label='Courier API errors'
            value={data ? data.summary.courierFailed : "…"}
            tone='text-red-400'
          />
        </button>
        <StatTile
          label='Orders in this view'
          value={data ? data.pagination.total.toLocaleString() : "…"}
        />
      </div>
      {error && <Notice tone='error'>{error}</Notice>}
      <div className='mb-4 flex flex-wrap items-end gap-3'>
        <label className='flex min-w-[220px] flex-1 flex-col gap-1'>
          <span className='font-mono text-[10px] uppercase tracking-widest text-slate-500'>
            Search
          </span>
          <span className='relative'>
            <Search
              size={14}
              className='pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500'
            />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder='Order id, email, name, phone or tracking code'
              className={`${inputClass} w-full pl-8`}
            />
          </span>
        </label>
        <FilterSelect
          label='Show'
          value={queue}
          options={QUEUE_OPTIONS}
          onChange={setQueue}
        />
        <FilterSelect
          label='Status'
          value={status}
          options={STATUS_OPTIONS}
          onChange={setStatus}
        />
        <FilterSelect
          label='Items'
          value={kind}
          options={KIND_OPTIONS}
          onChange={setKind}
        />
        <FilterSelect
          label='Courier'
          value={courier}
          options={COURIER_OPTIONS}
          onChange={setCourier}
        />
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
                  <th className='px-5 py-3 font-medium'>Delivery</th>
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
                      <div className='text-xs text-slate-500'>
                        {o.isPhysical ? "Includes physical items" : "Digital"}
                      </div>
                    </td>
                    <td className='px-3 py-3 text-slate-100'>
                      {formatMoney(o.totalAmount, o.currency)}
                    </td>
                    <td className='px-3 py-3'>
                      <Badge variant={statusVariant(o.status)}>{label(o.status)}</Badge>
                    </td>
                    <td className='px-5 py-3 text-xs'>
                      {!o.isPhysical ? (
                        <span className='text-slate-600'>—</span>
                      ) : o.awaitingConfirmation ? (
                        <span className='font-semibold text-orange-400'>Confirm order</span>
                      ) : o.deliveryTrackingNumber ? (
                        <span className='text-slate-300'>
                          {o.deliveryCourierName ? `${o.deliveryCourierName} · ` : ""}
                          <span className='font-mono'>{o.deliveryTrackingNumber}</span>
                        </span>
                      ) : o.courierTrackingCode ? (
                        <span className='text-slate-300'>
                          {o.courierStatus ? label(o.courierStatus) : "sent"}
                        </span>
                      ) : o.courierLastError ? (
                        <span className='text-red-400'>Failed, retry</span>
                      ) : o.canUpdateDelivery ? (
                        <span className='text-slate-400'>{label(o.status)}</span>
                      ) : (
                        <span className='text-slate-500'>—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <Pager
            pagination={data?.pagination ?? null}
            onPage={setPage}
          />
        </div>
      </div>
      <div className='mt-6'>
        <CourierPanel />
      </div>
      {openId && (
        <OrderDetail
          orderId={openId}
          onClose={() => setOpenId(null)}
          onChanged={() => void load()}
        />
      )}
    </div>
  );
}
