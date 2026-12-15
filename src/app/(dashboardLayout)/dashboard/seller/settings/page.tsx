"use client";

import { apiClient } from "@/lib/api/client";
import { DISTRICT_NAMES } from "@/lib/seller/districts";
import type { Shop } from "@/lib/seller/types";
import { uploadSellerImage } from "@/lib/seller/upload";
import { ImagePlus, Loader2, Store } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useSellerShop } from "../SellerShopContext";

const input =
  "mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500";

export default function SellerSettingsPage() {
  const { shop, reload } = useSellerShop();
  const [form, setForm] = useState({ contactName: "", shopName: "", phoneNumber: "", address: "", district: "", logoUrl: "" });
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!shop) return;
    setForm({
      contactName: shop.contactName,
      shopName: shop.shopName ?? "",
      phoneNumber: "",
      address: shop.address,
      district: shop.district,
      logoUrl: shop.logoUrl ?? "",
    });
  }, [shop]);

  const set = (key: keyof typeof form, value: string) => setForm(f => ({ ...f, [key]: value }));

  async function uploadLogo(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setMessage(null);
    try {
      set("logoUrl", await uploadSellerImage(file));
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : "Upload failed." });
    } finally {
      setUploading(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    const r = await apiClient.patch<Shop>("/seller/me", {
      contactName: form.contactName.trim(),
      shopName: form.shopName.trim() || null,
      ...(form.phoneNumber.trim() ? { phoneNumber: form.phoneNumber.trim() } : {}),
      address: form.address.trim(),
      district: form.district,
      logoUrl: form.logoUrl || null,
    });
    setBusy(false);
    if (!r.success) {
      setMessage({ ok: false, text: r.message || "Your shop could not be saved." });
      return;
    }
    const wasRejected = shop?.status === "REJECTED";
    setMessage({
      ok: true,
      text: wasRejected ? "Saved. Your shop was sent to Aloskill for review again." : "Shop details saved.",
    });
    set("phoneNumber", "");
    await reload();
  }

  if (!shop) return <div className='h-72 animate-pulse rounded-2xl border border-slate-200 bg-white' />;

  return (
    <form onSubmit={submit} className='max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-white p-6'>
      {message ? (
        <p className={`rounded-lg px-3 py-2 text-sm ${message.ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
          {message.text}
        </p>
      ) : null}

      <div className='flex items-center gap-4'>
        <div className='flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 text-slate-400'>
          {form.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={form.logoUrl} alt='Shop logo' className='h-full w-full object-cover' />
          ) : (
            <Store className='h-8 w-8' />
          )}
        </div>
        <div className='space-y-1'>
          <label className='inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50'>
            {uploading ? <Loader2 className='h-4 w-4 animate-spin' /> : <ImagePlus className='h-4 w-4' />}
            {form.logoUrl ? "Change logo" : "Upload logo"}
            <input type='file' accept='image/jpeg,image/png,image/webp' className='sr-only' disabled={uploading} onChange={e => void uploadLogo(e.target.files?.[0])} />
          </label>
          {form.logoUrl ? (
            <button type='button' onClick={() => set("logoUrl", "")} className='block text-xs text-slate-500 underline'>
              Remove logo
            </button>
          ) : null}
        </div>
      </div>

      <div className='grid gap-4 sm:grid-cols-2'>
        <label className='block text-sm font-medium text-slate-700'>
          Your name
          <input className={input} value={form.contactName} maxLength={100} onChange={e => set("contactName", e.target.value)} />
        </label>
        <label className='block text-sm font-medium text-slate-700'>
          Shop or company name (optional)
          <input className={input} value={form.shopName} maxLength={120} onChange={e => set("shopName", e.target.value)} />
        </label>
        <label className='block text-sm font-medium text-slate-700'>
          Mobile number
          <input
            className={input}
            value={form.phoneNumber}
            inputMode='tel'
            onChange={e => set("phoneNumber", e.target.value)}
            placeholder={`Ends in ${shop.phoneLastFour}. Type a new one to change it.`}
          />
        </label>
        <label className='block text-sm font-medium text-slate-700'>
          District
          <select className={input} value={form.district} onChange={e => set("district", e.target.value)}>
            {DISTRICT_NAMES.map(name => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
            {form.district && !DISTRICT_NAMES.includes(form.district) ? <option value={form.district}>{form.district}</option> : null}
          </select>
        </label>
        <label className='block text-sm font-medium text-slate-700 sm:col-span-2'>
          Address
          <input className={input} value={form.address} maxLength={255} onChange={e => set("address", e.target.value)} />
        </label>
      </div>

      <p className='text-xs text-slate-500'>
        Buyers see your shop name (or your name if you leave it empty) as &ldquo;Sold by&rdquo; on your products. Your phone and
        address are only seen by Aloskill.
      </p>

      <button
        type='submit'
        disabled={busy || uploading}
        className='inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-50'
      >
        {busy ? <Loader2 className='h-4 w-4 animate-spin' /> : null}
        Save shop
      </button>
    </form>
  );
}
