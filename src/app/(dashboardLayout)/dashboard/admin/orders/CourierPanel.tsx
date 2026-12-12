"use client";

import { Pause, Play, Power, Truck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiClient } from "@/lib/api/client";
import { buttonClass, cardClass, inputClass, Notice } from "../AdminUi";

type CourierRow = {
  courier: "STEADFAST" | "PATHAO" | "REDX";
  label: string;
  integrated: boolean;
  configured: boolean;
  isEnabled: boolean;
  isPaused: boolean;
  pauseReason: string | null;
  available: boolean;
};
type CourierList = {
  couriers: CourierRow[];
  ordersWaitingForCourier: number;
  autoSendToCourier: boolean;
};

const stateOf = (c: CourierRow) =>
  !c.integrated
    ? { text: "Not connected yet", cls: "bg-slate-500/10 text-slate-400" }
    : !c.configured
      ? { text: "API keys missing", cls: "bg-amber-500/10 text-amber-400" }
      : !c.isEnabled
        ? { text: "Off", cls: "bg-slate-500/10 text-slate-400" }
        : c.isPaused
          ? { text: "Paused", cls: "bg-amber-500/10 text-amber-400" }
          : { text: "Taking parcels", cls: "bg-emerald-500/10 text-emerald-400" };

/**
 * Courier API switches. New orders are confirmed and shipped by hand unless
 * "send automatically" is on; the per-order Send to courier action needs a
 * courier that is on and not paused.
 *
 * Admin switches for each courier. Pausing stops new parcels right away; buyers
 * who chose a paused courier are sent with the next available one.
 */
export default function CourierPanel() {
  const [data, setData] = useState<CourierList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const r = await apiClient.get<CourierList>("/order/admin/couriers");
    if (r.success && r.data) {
      setData(r.data);
      setError(null);
    } else setError(r.message ?? "Could not load couriers.");
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const update = async (c: CourierRow, body: Record<string, unknown>) => {
    setBusy(c.courier);
    const r = await apiClient.patch(`/order/admin/couriers/${c.courier}`, body);
    setBusy(null);
    if (!r.success) setError(r.message ?? `Could not update ${c.label}.`);
    else void load();
  };

  const setAutoSend = async (autoSendToCourier: boolean) => {
    setBusy("auto-send");
    const r = await apiClient.patch("/order/admin/couriers/auto-send", { autoSendToCourier });
    setBusy(null);
    if (!r.success) setError(r.message ?? "Could not change automatic sending.");
    else void load();
  };

  return (
    <div className={`${cardClass} mb-6 p-5`}>
      <div className='mb-3 flex flex-wrap items-center justify-between gap-2'>
        <h2 className='flex items-center gap-2 font-semibold text-slate-100'>
          <Truck
            size={16}
            className='text-orange-400'
          />{" "}
          Couriers
        </h2>
        {data && data.ordersWaitingForCourier > 0 && (
          <span className='text-xs text-amber-400'>
            {data.ordersWaitingForCourier} order(s) are waiting for a courier. Turn one on, then use
            Send to courier.
          </span>
        )}
      </div>
      {error && <Notice tone='error'>{error}</Notice>}
      {!data && !error && <p className='text-sm text-slate-500'>Loading couriers…</p>}
      {data && (
        <label className='mb-4 flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-sm'>
          <input
            type='checkbox'
            className='mt-0.5'
            checked={data.autoSendToCourier}
            disabled={busy === "auto-send"}
            onChange={e => void setAutoSend(e.target.checked)}
          />
          <span>
            <span className='font-semibold text-slate-100'>
              Send new orders to the courier automatically
            </span>
            <span className='block text-xs text-slate-400'>
              {data.autoSendToCourier
                ? "On: paid and Cash on Delivery orders are booked with an available courier as soon as they come in."
                : "Off: new orders wait for you to confirm them and update each delivery step by hand."}
            </span>
          </span>
        </label>
      )}
      <div className='grid grid-cols-1 gap-3 md:grid-cols-3'>
        {data?.couriers.map(c => {
          const state = stateOf(c);
          const canSwitch = c.integrated && c.configured;
          return (
            <div
              key={c.courier}
              className='rounded-xl border border-slate-800 bg-slate-950/60 p-4'
            >
              <div className='flex items-center justify-between gap-2'>
                <span className='font-semibold text-slate-100'>{c.label}</span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${state.cls}`}>
                  {state.text}
                </span>
              </div>
              {c.isPaused && c.pauseReason && (
                <p className='mt-1 text-xs text-slate-400'>Reason: {c.pauseReason}</p>
              )}
              {!c.integrated && (
                <p className='mt-2 text-xs text-slate-500'>
                  Needs a {c.label} merchant account and API access before it can be connected.
                </p>
              )}
              {canSwitch && (
                <div className='mt-3 space-y-2'>
                  {c.isEnabled && !c.isPaused && (
                    <input
                      className={`${inputClass} w-full`}
                      placeholder='Pause reason (optional)'
                      maxLength={300}
                      value={reasons[c.courier] ?? ""}
                      onChange={e => setReasons(r => ({ ...r, [c.courier]: e.target.value }))}
                    />
                  )}
                  <div className='flex flex-wrap gap-2'>
                    {c.isEnabled && !c.isPaused && (
                      <button
                        type='button'
                        disabled={busy === c.courier}
                        onClick={() =>
                          void update(c, {
                            isPaused: true,
                            pauseReason: reasons[c.courier]?.trim() || null,
                          })
                        }
                        className={buttonClass.ghost}
                      >
                        <Pause size={13} /> Pause
                      </button>
                    )}
                    {c.isEnabled && c.isPaused && (
                      <button
                        type='button'
                        disabled={busy === c.courier}
                        onClick={() => void update(c, { isPaused: false })}
                        className={buttonClass.success}
                      >
                        <Play size={13} /> Resume
                      </button>
                    )}
                    <button
                      type='button'
                      disabled={busy === c.courier}
                      onClick={() => void update(c, { isEnabled: !c.isEnabled })}
                      className={c.isEnabled ? buttonClass.danger : buttonClass.success}
                    >
                      <Power size={13} /> {c.isEnabled ? "Turn off" : "Turn on"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
