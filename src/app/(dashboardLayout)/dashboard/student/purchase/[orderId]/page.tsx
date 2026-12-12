"use client";

import { clearPurchasedCartItems } from "@/lib/course/checkout";
import { useSessionContext } from "@/app/contexts/SessionContext";
import { apiClient } from "@/lib/api/client";
import { ArrowLeft, Check, MapPin, PackageCheck, Phone, RefreshCw, Truck } from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import DashboardState from "../../components/DashboardState";
import {
  paymentMethodLabel,
  purchaseStatusLabel,
  orderStatusLabel,
  type OrderStatus,
  type StudentOrder,
} from "../../orders/types";

const trackingSteps: { status: OrderStatus; label: string }[] = [
  { status: "PENDING", label: "Order placed" },
  { status: "CONFIRMED", label: "Order confirmed" },
  { status: "PROCESSING", label: "Processing" },
  { status: "SHIPPED", label: "Shipped" },
  { status: "OUT_FOR_DELIVERY", label: "Out for delivery" },
  { status: "DELIVERED", label: "Delivered" },
];

/** Payment is settled (or not needed) for orders in these states. */
const PAID_STATUSES: OrderStatus[] = [
  "PAID",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

const progressRank: Partial<Record<OrderStatus, number>> = {
  PENDING: 0,
  // Paid but not yet confirmed by the team: still at "Order placed".
  PAID: 0,
  CONFIRMED: 1,
  PROCESSING: 2,
  SHIPPED: 3,
  OUT_FOR_DELIVERY: 4,
  DELIVERED: 5,
};

const COURIER_LABELS: Record<string, string> = {
  STEADFAST: "Steadfast",
  PATHAO: "Pathao",
  REDX: "RedX",
  PAPERFLY: "Paperfly",
};
const courierLabel = (value?: string | null) => (value ? (COURIER_LABELS[value] ?? value) : null);

function formatDate(value?: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-BD", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export default function OrderTrackingPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const searchParams = useSearchParams();
  const { setCartUpdate } = useSessionContext();
  const cleared = useRef<string | null>(null);
  const [order, setOrder] = useState<StudentOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshingTracking, setRefreshingTracking] = useState(false);
  const [trackingError, setTrackingError] = useState("");

  const loadOrder = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiClient.get<StudentOrder>(`/order/my-orders/${orderId}`);
      if (!response.success || !response.data) throw new Error("Order not found");
      setOrder(response.data);
    } catch {
      setError("This order could not be found or does not belong to your account.");
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder]);

  const refreshTracking = async () => {
    setRefreshingTracking(true);
    setTrackingError("");
    try {
      const response = await apiClient.post<{
        trackingAvailable: boolean;
        courierStatus: string | null;
      }>(`/order/my-orders/${orderId}/refresh-tracking`, {});
      if (!response.success) throw new Error("Tracking refresh failed");
      await loadOrder();
    } catch {
      setTrackingError(
        "Live courier tracking is temporarily unavailable. Please try again shortly."
      );
    } finally {
      setRefreshingTracking(false);
    }
  };

  useEffect(() => {
    if (!order || cleared.current === order.id || !PAID_STATUSES.includes(order.status)) return;
    // This follows an owned order response, never a success query parameter.
    clearPurchasedCartItems(order.orderItems, order.id);
    cleared.current = order.id;
    setCartUpdate?.(previous => !previous);
  }, [order, setCartUpdate]);

  const currentRank = useMemo(() => {
    if (!order) return 0;
    const itemRank = order.orderItems.reduce((rank, item) => {
      if (item.status === "DELIVERED") return Math.max(rank, 5);
      if (item.status === "SHIPPED") return Math.max(rank, 3);
      return rank;
    }, 0);
    return Math.max(progressRank[order.status] ?? 0, itemRank);
  }, [order]);

  if (loading)
    return (
      <DashboardState
        kind='loading'
        title='Loading order tracking'
        description='Getting the latest order and courier information.'
      />
    );
  if (error || !order)
    return (
      <DashboardState
        kind='error'
        title='Order tracking is unavailable'
        description={error}
        action={
          <Link
            href='/dashboard/student/purchase'
            className='rounded-lg bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600'
          >
            Back to purchases
          </Link>
        }
      />
    );

  const physical = order.orderItems.some(item => item.format === "PHYSICAL");
  const cashOnDelivery = order.paymentMethod === "CASH_ON_DELIVERY";
  // Cash on Delivery is paid at the door, so its digital items open on delivery.
  const fulfilled = cashOnDelivery
    ? order.status === "DELIVERED"
    : PAID_STATUSES.includes(order.status);
  const cancelled = ["CANCELLED", "FAILED", "RETURNED"].includes(order.status);
  const discount = Number(order.discountAmount ?? 0);
  const subtotal = Number(order.totalAmount) - Number(order.shippingCost) + discount;
  const courierItem = order.orderItems.find(item => item.trackingNumber || item.courierName);
  const courierName =
    order.deliveryCourierName ?? courierLabel(order.courierName ?? courierItem?.courierName);
  const trackingCode =
    order.deliveryTrackingNumber ?? order.courierTrackingCode ?? courierItem?.trackingNumber;
  const liveTracking = Boolean(order.courierTrackingCode);
  const events = order.statusEvents ?? [];
  const courierStatus = order.courierStatus?.replaceAll("_", " ");

  return (
    <div className='space-y-5'>
      <Link
        href='/dashboard/student/purchase'
        className='inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-orange-dark'
      >
        <ArrowLeft className='h-4 w-4' /> Purchases & Orders
      </Link>

      {searchParams.get("placed") === "true" && order.paymentMethod === "CASH_ON_DELIVERY" && (
        <div className='flex gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800'>
          <PackageCheck className='h-5 w-5 shrink-0' />
          <div>
            <p className='font-semibold'>Your Cash on Delivery order has been placed.</p>
            <p className='mt-0.5 text-sm'>
              Pay ৳{Number(order.totalAmount).toFixed(2)} when the order arrives.
            </p>
          </div>
        </div>
      )}

      {fulfilled && (
        <div
          role='status'
          className='rounded-xl border border-green-200 bg-green-50 p-5 text-green-900'
        >
          <h1 className='text-xl font-bold'>
            {physical && order.status === "PAID" ? "Payment received" : "Order confirmed"}
          </h1>
          <p className='mt-2 text-sm'>
            {order.paymentMethod === "NO_PAYMENT_REQUIRED"
              ? "No payment was required. Your courses and digital products are ready."
              : "Your payment is confirmed. Your digital products are ready."}
          </p>
        </div>
      )}
      {!fulfilled && !cancelled && (
        <div
          role='status'
          className='rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900'
        >
          {cashOnDelivery
            ? order.status === "PENDING"
              ? "Your order is placed. Our team will confirm it soon. Payment is due on delivery."
              : "Your order is on its way. Payment is due on delivery."
            : "Your order is pending payment. Access will be available after payment is confirmed."}
          <button
            type='button'
            className='ml-3 font-semibold underline'
            onClick={() => void loadOrder()}
          >
            Refresh order status
          </button>
        </div>
      )}
      <section className='rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7'>
        <div className='flex flex-col gap-4 border-b border-gray-100 pb-5 sm:flex-row sm:items-start sm:justify-between'>
          <div>
            <p className='text-sm text-muted'>Order</p>
            <h1 className='mt-1 break-all text-xl font-bold text-navy'>#{order.id}</h1>
            <p className='mt-2 text-sm text-muted'>Placed {formatDate(order.createdAt)}</p>
          </div>
          <div className='sm:text-right'>
            <span
              className={`inline-flex rounded-full px-3 py-1.5 text-xs font-semibold ${cancelled ? "bg-red-50 text-red-700" : "bg-orange-50 text-orange-dark"}`}
            >
              {purchaseStatusLabel(order)}
            </span>
            <p className='mt-2 text-sm font-medium text-gray-700'>
              {paymentMethodLabel(order.paymentMethod)}
            </p>
          </div>
        </div>

        {cancelled ? (
          <div className='mt-6 rounded-lg bg-red-50 p-4 text-sm font-medium text-red-700'>
            {order.status === "RETURNED"
              ? "This parcel was returned to us. Contact support if you still want the items."
              : `This order is ${order.status.toLowerCase()}.`}
          </div>
        ) : physical ? (
          <ol className='mt-8 grid gap-0 sm:grid-cols-6'>
            {trackingSteps.map((step, index) => {
              const complete = index <= currentRank;
              return (
                <li
                  key={step.status}
                  className='relative flex gap-3 pb-6 sm:block sm:pb-0 sm:text-center'
                >
                  {index < trackingSteps.length - 1 && (
                    <span
                      className={`absolute left-3 top-6 h-full w-0.5 sm:left-1/2 sm:top-3 sm:h-0.5 sm:w-full ${index < currentRank ? "bg-orange-500" : "bg-gray-200"}`}
                    />
                  )}
                  <span
                    className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 sm:mx-auto ${complete ? "border-orange-500 bg-orange-500 text-white" : "border-gray-300 bg-white"}`}
                  >
                    {complete && <Check className='h-3.5 w-3.5' />}
                  </span>
                  <span
                    className={`text-sm sm:mt-3 sm:block ${complete ? "font-semibold text-navy" : "text-muted"}`}
                  >
                    {step.label}
                  </span>
                </li>
              );
            })}
          </ol>
        ) : null}

        {physical && (
          <div className='mt-8 rounded-xl border border-gray-100 bg-gray-50 p-4'>
            <div className='flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between'>
              <div>
                <p className='text-xs font-semibold uppercase tracking-wide text-gray-400'>
                  Courier shipment
                </p>
                <p className='mt-1 font-semibold text-gray-900'>
                  {courierName ?? "Courier assignment pending"}
                </p>
                <p className='mt-1 break-all text-sm text-gray-600'>
                  {trackingCode
                    ? `Tracking ID: ${trackingCode}`
                    : "Tracking details will appear here once your parcel is handed to the courier."}
                </p>
              </div>
              <span className='inline-flex w-fit rounded-full bg-orange-100 px-3 py-1.5 text-xs font-semibold capitalize text-orange-700'>
                {courierStatus ?? orderStatusLabel[order.status]}
              </span>
            </div>
            {liveTracking && (
              <div className='mt-4 flex flex-col gap-3 border-t border-gray-200 pt-4 sm:flex-row sm:items-center sm:justify-between'>
                <p className='text-xs text-gray-500'>
                  Last checked: {formatDate(order.courierStatusUpdatedAt)}
                </p>
                <button
                  type='button'
                  onClick={() => void refreshTracking()}
                  disabled={refreshingTracking || !trackingCode}
                  className='inline-flex items-center justify-center gap-2 rounded-lg border border-orange-200 bg-white px-4 py-2 text-sm font-semibold text-orange-600 hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-50'
                >
                  <RefreshCw className={`h-4 w-4 ${refreshingTracking ? "animate-spin" : ""}`} />{" "}
                  {refreshingTracking ? "Checking the courier…" : "Refresh live tracking"}
                </button>
              </div>
            )}
            {trackingError && (
              <p
                role='alert'
                className='mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700'
              >
                {trackingError}
              </p>
            )}
          </div>
        )}

        {physical && (
          <div className='mt-6'>
            <p className='text-xs font-semibold uppercase tracking-wide text-gray-400'>
              Delivery updates
            </p>
            <ol className='mt-3 space-y-3 border-l-2 border-orange-100 pl-4'>
              <li>
                <p className='text-sm font-semibold text-navy'>Order placed</p>
                <p className='text-xs text-gray-500'>{formatDate(order.createdAt)}</p>
              </li>
              {events.map(event => (
                <li key={event.id}>
                  <p className='text-sm font-semibold text-navy'>
                    {orderStatusLabel[event.status] ?? event.status}
                  </p>
                  <p className='text-xs text-gray-500'>{formatDate(event.createdAt)}</p>
                  {(event.courierName || event.trackingNumber) && (
                    <p className='mt-1 break-all text-xs text-gray-600'>
                      {[
                        event.courierName,
                        event.trackingNumber && `Tracking ${event.trackingNumber}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                  {event.note && (
                    <p className='mt-1 whitespace-pre-line text-sm text-gray-700'>{event.note}</p>
                  )}
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>

      <div className='grid gap-5 lg:grid-cols-[1.4fr_0.8fr]'>
        <section className='rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6'>
          <h2 className='font-bold text-navy'>Order items</h2>
          <div className='mt-4 divide-y divide-gray-100'>
            {order.orderItems.map(item => (
              <div
                key={item.id}
                className='flex items-center justify-between gap-4 py-4'
              >
                <div className='flex min-w-0 items-center gap-3'>
                  {item.product?.imageUrls[0] && (
                    <img
                      src={item.product.imageUrls[0]}
                      alt={item.product.title}
                      className='h-12 w-12 shrink-0 rounded object-cover'
                    />
                  )}
                  <div>
                    <p className='truncate font-medium text-gray-900'>
                      {item.product?.title ?? item.book?.title ?? item.course?.title ?? "Item"}
                    </p>
                    <p className='mt-1 text-xs text-gray-500'>
                      {item.product
                        ? "Physical product"
                        : item.format === "PHYSICAL"
                          ? "Physical book"
                          : item.book
                            ? "E-book"
                            : "Course"}{" "}
                      · Qty {item.quantity}
                    </p>
                  </div>
                </div>
                <p className='shrink-0 font-semibold text-navy'>
                  ৳{Number(item.price).toFixed(2)}
                  {fulfilled && item.course?.id && (
                    <Link
                      href={`/watch-video/${item.course.id}`}
                      className='mt-2 block text-sm text-orange-700 underline'
                    >
                      Start learning
                    </Link>
                  )}
                  {fulfilled && item.book && item.format === "DIGITAL" && (
                    <a
                      href={`/api/student-books/${item.id}?mode=download`}
                      className='mt-2 block text-sm text-orange-700 underline'
                    >
                      Download eBook
                    </a>
                  )}
                  {physical && item.format === "PHYSICAL" && (
                    <span className='mt-2 block text-xs font-normal text-gray-500'>
                      Delivery details above
                    </span>
                  )}
                </p>
              </div>
            ))}
          </div>
        </section>

        <div className='space-y-5'>
          <section className='rounded-xl border border-gray-200 bg-white p-5 shadow-sm'>
            <h2 className='font-bold text-navy'>Payment summary</h2>
            <dl className='mt-4 space-y-3 text-sm'>
              <div className='flex justify-between text-muted'>
                <dt>Subtotal</dt>
                <dd>৳{subtotal.toFixed(2)}</dd>
              </div>
              {discount > 0 && (
                <div className='flex justify-between text-emerald-700'>
                  <dt>Coupon {order.couponCode}</dt>
                  <dd>−৳{discount.toFixed(2)}</dd>
                </div>
              )}
              <div className='flex justify-between text-muted'>
                <dt>Shipping</dt>
                <dd>৳{Number(order.shippingCost).toFixed(2)}</dd>
              </div>
              <div className='flex justify-between border-t border-gray-100 pt-3 text-base font-bold text-navy'>
                <dt>Total</dt>
                <dd className='text-orange-dark'>৳{Number(order.totalAmount).toFixed(2)}</dd>
              </div>
            </dl>
          </section>
          {order.shippingAddress && (
            <section className='rounded-xl border border-gray-200 bg-white p-5 shadow-sm'>
              <h2 className='flex items-center gap-2 font-bold text-navy'>
                <MapPin className='h-4 w-4 text-orange-dark' /> Delivery address
              </h2>
              <div className='mt-4 space-y-1 text-sm text-muted'>
                <p className='font-semibold text-navy'>{order.shippingAddress.fullName}</p>
                <p>{order.shippingAddress.addressLine}</p>
                <p>
                  {order.shippingAddress.city} {order.shippingAddress.postalCode}
                </p>
                <p className='flex items-center gap-2 pt-2'>
                  <Phone className='h-3.5 w-3.5' /> {order.shippingAddress.phone}
                </p>
              </div>
            </section>
          )}
        </div>
      </div>

      <div className='flex flex-col gap-3 sm:flex-row'>
        <Link
          href='/dashboard/student/books'
          className='inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-navy hover:border-orange-300 hover:text-orange-dark'
        >
          <Truck className='h-4 w-4' /> View my books
        </Link>
        <Link
          href='/books'
          className='inline-flex items-center justify-center rounded-lg bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600'
        >
          Continue shopping
        </Link>
      </div>
    </div>
  );
}
