"use client";

import { Check, Copy, Gift, Undo2 } from "lucide-react";
import { useState } from "react";
import { apiClient } from "@/lib/api/client";
import type { MyGamification, RewardCoupon } from "@/lib/gamification/types";

const STATUS: Record<RewardCoupon["status"], { label: string; cls: string }> = {
  active: { label: "Ready to use", cls: "bg-emerald-50 text-emerald-700" },
  used: { label: "Used", cls: "bg-gray-100 text-gray-600" },
  expired: { label: "Expired", cls: "bg-amber-50 text-amber-700" },
  cancelled: { label: "Returned", cls: "bg-gray-100 text-gray-500" },
};

const n = (v: number) => v.toLocaleString("en-US");
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** Spend points on a one-time coupon, and see or return the coupons already bought. */
export default function RewardsPanel({ me, onChange }: { me: MyGamification; onChange: () => void }) {
  const { redeem, balance } = me;
  const minAmount = Math.ceil(redeem.minPoints / redeem.pointsPerTaka);
  const maxAmount = Math.floor(balance / redeem.pointsPerTaka);
  const [amount, setAmount] = useState(String(minAmount));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const value = Math.floor(Number(amount) || 0);
  const cost = value * redeem.pointsPerTaka;
  const canRedeem = redeem.enabled && me.enabled && value >= minAmount && cost <= balance;

  const submit = async () => {
    setBusy(true);
    setError(null);
    const r = await apiClient.post<{ code: string; amount: number; points: number }>("/gamification/redeem", { amount: value });
    setBusy(false);
    if (!r.success || !r.data) {
      setError(r.message ?? "Could not create the coupon.");
      return;
    }
    setNotice(`Coupon ${r.data.code} is ready: ৳${n(r.data.amount)} off your next order.`);
    onChange();
  };

  const giveBack = async (c: RewardCoupon) => {
    setBusy(true);
    setError(null);
    const r = await apiClient.delete<{ refunded: number }>(`/gamification/rewards/${c.id}`);
    setBusy(false);
    if (!r.success) {
      setError(r.message ?? "Could not return the coupon.");
      return;
    }
    setNotice(`${n(r.data?.refunded ?? c.points)} points are back in your balance.`);
    onChange();
  };

  const copy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      setCopied(null);
    }
  };

  return (
    <section className='rounded-xl border border-gray-100 bg-white p-4'>
      <div className='mb-1 flex items-center gap-2'>
        <Gift className='h-4 w-4 text-orange-500' aria-hidden='true' />
        <h2 className='font-semibold text-gray-900'>Spend points</h2>
      </div>
      <p className='mb-4 text-sm text-gray-600'>
        You have <span className='font-semibold text-gray-900'>{n(balance)}</span> points to spend. {n(redeem.pointsPerTaka)} points = ৳1
        off. Coupons are single use, work only for you, and last {redeem.validDays} days. Any value above your order total is not kept.
      </p>
      {error && <p className='mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700'>{error}</p>}
      {notice && <p className='mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800'>{notice}</p>}

      {!redeem.enabled || !me.enabled ? (
        <p className='text-sm text-gray-500'>Spending points is paused right now.</p>
      ) : maxAmount < minAmount ? (
        <p className='text-sm text-gray-500'>
          You can get a coupon from {n(redeem.minPoints)} points (৳{n(minAmount)}). {n(Math.max(0, redeem.minPoints - balance))} to go.
        </p>
      ) : (
        <div className='flex flex-wrap items-end gap-3'>
          <label className='flex flex-col gap-1 text-sm text-gray-700'>
            Coupon value (৳)
            <input
              type='number'
              min={minAmount}
              max={maxAmount}
              step={1}
              value={amount}
              onChange={e => setAmount(e.target.value)}
              className='w-36 rounded-lg border border-gray-200 px-3 py-2 text-gray-900 outline-none focus:border-orange-400'
            />
          </label>
          <div className='pb-2 text-sm text-gray-600'>
            Costs <span className='font-semibold tabular-nums text-gray-900'>{n(cost)}</span> points · up to ৳{n(maxAmount)}
          </div>
          <button
            type='button'
            disabled={!canRedeem || busy}
            onClick={() => void submit()}
            className='rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50'
          >
            {busy ? "Working…" : "Get coupon"}
          </button>
        </div>
      )}

      {me.rewards.length > 0 && (
        <ul className='mt-5 divide-y divide-gray-100 border-t border-gray-100'>
          {me.rewards.map(c => (
            <li key={c.id} className='flex flex-wrap items-center justify-between gap-3 py-3 text-sm'>
              <div>
                <div className='flex items-center gap-2'>
                  <span className='font-mono font-semibold text-gray-900'>{c.code}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS[c.status].cls}`}>{STATUS[c.status].label}</span>
                </div>
                <div className='text-xs text-gray-500'>
                  ৳{n(c.amount)} off · {n(c.points)} points · {c.endsAt ? `valid until ${day(c.endsAt)}` : `from ${day(c.createdAt)}`}
                </div>
              </div>
              <div className='flex gap-2'>
                {c.status === "active" && (
                  <button
                    type='button'
                    onClick={() => void copy(c.code)}
                    className='inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-50'
                  >
                    {copied === c.code ? <Check className='h-3.5 w-3.5' /> : <Copy className='h-3.5 w-3.5' />}
                    {copied === c.code ? "Copied" : "Copy code"}
                  </button>
                )}
                {(c.status === "active" || c.status === "expired") && (
                  <button
                    type='button'
                    disabled={busy}
                    onClick={() => void giveBack(c)}
                    className='inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50'
                  >
                    <Undo2 className='h-3.5 w-3.5' /> Return points
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
