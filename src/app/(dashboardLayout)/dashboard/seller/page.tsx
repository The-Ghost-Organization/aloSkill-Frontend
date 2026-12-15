"use client";

import { apiClient } from "@/lib/api/client";
import { taka, type SellerOverview } from "@/lib/seller/types";
import { AlertTriangle, ArrowRight, Boxes, CheckCircle2, Clock3, Package, PenLine, Wallet } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

function Stat({ label, value, icon: Icon, hint }: { label: string; value: string | number; icon: typeof Package; hint?: string }) {
  return (
    <div className='rounded-2xl border border-slate-200 bg-white p-5'>
      <div className='flex items-center justify-between'>
        <p className='text-sm font-medium text-slate-500'>{label}</p>
        <Icon className='h-5 w-5 text-orange-500' />
      </div>
      <p className='mt-2 text-2xl font-bold text-slate-900'>{value}</p>
      {hint ? <p className='mt-1 text-xs text-slate-500'>{hint}</p> : null}
    </div>
  );
}

export default function SellerOverviewPage() {
  const [data, setData] = useState<SellerOverview | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    void apiClient.get<SellerOverview>("/seller/me/overview").then(r => {
      if (!live) return;
      if (r.success && r.data) setData(r.data);
      else setError(r.message || "Your dashboard could not be loaded.");
    });
    return () => {
      live = false;
    };
  }, []);

  if (error) return <p className='rounded-xl bg-red-50 p-4 text-sm text-red-700'>{error}</p>;
  if (!data) return <div className='h-72 animate-pulse rounded-2xl border border-slate-200 bg-white' />;

  const p = data.products;
  const todo = [
    p.rejected ? { text: `${p.rejected} product${p.rejected > 1 ? "s" : ""} need changes before Aloskill can approve them.`, href: "/dashboard/seller/products?status=REJECTED" } : null,
    p.draft && data.shop.canSell ? { text: `${p.draft} draft${p.draft > 1 ? "s" : ""} not sent for review yet.`, href: "/dashboard/seller/products?status=DRAFT" } : null,
    p.lowStock ? { text: `${p.lowStock} product${p.lowStock > 1 ? "s are" : " is"} almost out of stock at Aloskill. Send more stock soon.`, href: "/dashboard/seller/products?status=APPROVED" } : null,
  ].filter((x): x is { text: string; href: string } => Boolean(x));

  return (
    <div className='space-y-6 pb-8'>
      <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4'>
        <Stat label='On sale' value={p.approved} icon={CheckCircle2} hint={p.changesWaiting ? `${p.changesWaiting} with changes waiting for review` : undefined} />
        <Stat label='Waiting for review' value={p.pending} icon={Clock3} hint={`${p.draft} draft${p.draft === 1 ? "" : "s"}`} />
        <Stat label='Sold this month' value={data.thisMonth.unitsSold} icon={Boxes} hint={`${taka(data.thisMonth.salesAmount)} in sales`} />
        <Stat label='Available to withdraw' value={taka(data.earnings.available)} icon={Wallet} hint={`${taka(data.earnings.pending)} still in holding period`} />
      </div>

      {todo.length ? (
        <section className='rounded-2xl border border-amber-200 bg-amber-50 p-5'>
          <h2 className='flex items-center gap-2 text-sm font-semibold text-amber-900'>
            <AlertTriangle className='h-4 w-4' /> Needs your attention
          </h2>
          <ul className='mt-3 space-y-2'>
            {todo.map(item => (
              <li key={item.href}>
                <Link href={item.href} className='flex items-center justify-between gap-3 rounded-xl bg-white px-4 py-3 text-sm text-slate-700 hover:bg-amber-100/50'>
                  {item.text}
                  <ArrowRight className='h-4 w-4 shrink-0 text-amber-700' />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className='grid gap-4 md:grid-cols-3'>
        {[
          { href: "/dashboard/seller/products?new=1", icon: PenLine, title: "Add a product", text: "Books, stationery, pens, toys or learning tools. Aloskill reviews each one." },
          { href: "/dashboard/seller/combos", icon: Package, title: "Make a combo offer", text: "Sell two or more of your products together at a lower price." },
          { href: "/dashboard/seller/sales", icon: Boxes, title: "See your sales", text: "Every order with your products, its delivery status and your earning." },
        ].map(card => (
          <Link key={card.href} href={card.href} className='rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-orange-300 hover:shadow-sm'>
            <card.icon className='h-6 w-6 text-orange-500' />
            <h3 className='mt-3 font-semibold text-slate-900'>{card.title}</h3>
            <p className='mt-1 text-sm text-slate-500'>{card.text}</p>
          </Link>
        ))}
      </section>

      <section className='rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600'>
        <h2 className='font-semibold text-slate-900'>How selling works</h2>
        <ol className='mt-3 list-decimal space-y-1.5 pl-5'>
          <li>Add a product and send it for review. Aloskill checks the details and sets the final price.</li>
          <li>Send your stock to Aloskill. Stock counts are updated by Aloskill when it arrives.</li>
          <li>Aloskill packs, delivers and collects payment for every order.</li>
          <li>Your earning (sale price minus Aloskill&apos;s commission and any coupon you gave) becomes available after the holding period, and you can withdraw it from Payouts.</li>
        </ol>
      </section>
    </div>
  );
}
