"use client";

import { apiClient } from "@/lib/api/client";
import { taka, type ProductCategory, type ProductStatus, type SellerProduct } from "@/lib/seller/types";
import { uploadSellerImage } from "@/lib/seller/upload";
import { ImagePlus, Loader2, Pencil, Plus, Trash2, Undo2, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useSellerShop } from "../SellerShopContext";

type Draft = {
  title: string;
  description: string;
  category: string;
  imageUrls: string[];
  price: string;
  mrp: string;
  weight: string;
  bookAuthor: string;
  bookPublisher: string;
  isbn: string;
};

const EMPTY: Draft = {
  title: "",
  description: "",
  category: "",
  imageUrls: [],
  price: "",
  mrp: "",
  weight: "",
  bookAuthor: "",
  bookPublisher: "",
  isbn: "",
};

const STATUS: Record<ProductStatus, { label: string; tone: string }> = {
  DRAFT: { label: "Draft", tone: "bg-slate-100 text-slate-600" },
  PENDING: { label: "In review", tone: "bg-sky-50 text-sky-700" },
  APPROVED: { label: "On sale", tone: "bg-emerald-50 text-emerald-700" },
  REJECTED: { label: "Needs changes", tone: "bg-amber-50 text-amber-800" },
  SUSPENDED: { label: "Suspended", tone: "bg-red-50 text-red-700" },
};

const FILTERS: [string, string][] = [
  ["", "All"],
  ["APPROVED", "On sale"],
  ["PENDING", "In review"],
  ["REJECTED", "Needs changes"],
  ["DRAFT", "Drafts"],
];

const input =
  "mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500";

const isBooks = (category: string) => /book/i.test(category);

function toDraft(p: SellerProduct): Draft {
  // An approved product with a waiting change is edited from the change.
  const c = p.pendingChanges ?? {};
  return {
    title: c.title ?? p.title,
    description: c.description ?? p.description,
    category: c.category ?? p.category,
    imageUrls: c.imageUrls ?? p.imageUrls,
    price: String(c.proposedPrice ?? p.approvedPrice ?? p.proposedPrice),
    mrp: c.mrp !== undefined ? (c.mrp ?? "") : p.mrp === null ? "" : String(p.mrp),
    weight: String(c.weight ?? p.weight),
    bookAuthor: (c.bookAuthor !== undefined ? c.bookAuthor : p.bookAuthor) ?? "",
    bookPublisher: (c.bookPublisher !== undefined ? c.bookPublisher : p.bookPublisher) ?? "",
    isbn: (c.isbn !== undefined ? c.isbn : p.isbn) ?? "",
  };
}

export default function SellerProductsPage() {
  const router = useRouter();
  const params = useSearchParams();
  const { shop } = useSellerShop();
  const [products, setProducts] = useState<SellerProduct[] | null>(null);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [filter, setFilter] = useState(params.get("status") ?? "");
  const [editing, setEditing] = useState<{ product: SellerProduct | null; draft: Draft } | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    const response = await apiClient.get<SellerProduct[]>("/seller/me/products");
    if (response.success && response.data) setProducts(response.data);
    else setError(response.message || "Your products could not be loaded.");
  }, []);

  useEffect(() => {
    void load();
    void apiClient.get<ProductCategory[]>("/product/categories").then(r => {
      if (r.success && r.data) setCategories(r.data);
    });
  }, [load]);

  useEffect(() => {
    if (params.get("new") === "1") {
      setEditing({ product: null, draft: EMPTY });
      router.replace("/dashboard/seller/products");
    }
  }, [params, router]);

  const shown = useMemo(
    () => (products ?? []).filter(p => !filter || p.status === filter),
    [products, filter]
  );

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setEditing(e => (e ? { ...e, draft: { ...e.draft, [key]: value } } : e));

  async function addImages(files: FileList | null) {
    if (!editing || !files?.length) return;
    if (editing.draft.imageUrls.length + files.length > 6) {
      setFormError("Add at most 6 photos.");
      return;
    }
    setUploading(true);
    setFormError("");
    try {
      const urls: string[] = [];
      for (const file of Array.from(files)) urls.push(await uploadSellerImage(file));
      setEditing(e => (e ? { ...e, draft: { ...e.draft, imageUrls: [...e.draft.imageUrls, ...urls] } } : e));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function save(status: "DRAFT" | "PENDING", event?: FormEvent) {
    event?.preventDefault();
    if (!editing) return;
    const d = editing.draft;
    const price = Number(d.price);
    const mrp = d.mrp.trim() ? Number(d.mrp) : null;
    const weight = Number(d.weight);
    if (!d.title.trim() || d.description.trim().length < 10 || !d.category) {
      setFormError("Add a title, a description of at least 10 characters and a category.");
      return;
    }
    if (!d.imageUrls.length) return setFormError("Add at least one photo.");
    if (!(price > 0)) return setFormError("Enter the selling price.");
    if (mrp !== null && !(mrp >= price)) return setFormError("MRP must be the same as or higher than the selling price.");
    if (!Number.isInteger(weight) || weight < 1) return setFormError("Enter the weight in grams, for delivery charges.");

    setBusy(true);
    setFormError("");
    const body = {
      title: d.title.trim(),
      description: d.description.trim(),
      category: d.category,
      imageUrls: d.imageUrls,
      price: Math.round(price * 100) / 100,
      mrp: mrp === null ? null : Math.round(mrp * 100) / 100,
      weight,
      bookAuthor: isBooks(d.category) ? d.bookAuthor.trim() || null : null,
      bookPublisher: isBooks(d.category) ? d.bookPublisher.trim() || null : null,
      isbn: isBooks(d.category) ? d.isbn.trim() || null : null,
      status,
    };
    const response = editing.product
      ? await apiClient.patch<SellerProduct>(`/seller/me/products/${editing.product.id}`, body)
      : await apiClient.post<SellerProduct>("/seller/me/products", body);
    setBusy(false);
    if (!response.success) {
      setFormError(response.message || "The product could not be saved.");
      return;
    }
    const wasApproved = editing.product?.status === "APPROVED";
    setEditing(null);
    setNotice(
      wasApproved
        ? "Your changes were sent to Aloskill. The product stays on sale as it is until they are approved."
        : status === "PENDING"
          ? "Sent to Aloskill for review. You'll get a notification when it's decided."
          : "Draft saved."
    );
    await load();
  }

  async function withdraw(p: SellerProduct) {
    const response = await apiClient.delete(`/seller/me/products/${p.id}/changes`);
    setNotice(response.success ? "Change request withdrawn." : "");
    setError(response.success ? "" : response.message || "Could not withdraw the change.");
    await load();
  }

  async function remove(p: SellerProduct) {
    if (!window.confirm(`Delete "${p.title}"? This cannot be undone.`)) return;
    const response = await apiClient.delete(`/seller/me/products/${p.id}`);
    setNotice(response.success ? "Product deleted." : "");
    setError(response.success ? "" : response.message || "Could not delete the product.");
    await load();
  }

  const canSend = Boolean(shop?.canSell);
  const product = editing?.product ?? null;
  const locked = product?.status === "PENDING" || product?.status === "SUSPENDED";

  return (
    <div className='space-y-4 pb-8'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div className='flex flex-wrap gap-2'>
          {FILTERS.map(([value, label]) => (
            <button
              key={value}
              type='button'
              onClick={() => setFilter(value)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${
                filter === value ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type='button'
          onClick={() => {
            setFormError("");
            setEditing({ product: null, draft: EMPTY });
          }}
          className='inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-600'
        >
          <Plus className='h-4 w-4' /> Add product
        </button>
      </div>

      {notice ? <p className='rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700'>{notice}</p> : null}
      {error ? <p className='rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700'>{error}</p> : null}

      <div className='overflow-x-auto rounded-2xl border border-slate-200 bg-white'>
        {!products && !error ? <p className='p-8 text-center text-sm text-slate-500'>Loading products…</p> : null}
        {products && shown.length === 0 ? (
          <p className='p-8 text-center text-sm text-slate-500'>
            {products.length ? "No products here." : "No products yet. Add your first one to start selling."}
          </p>
        ) : null}
        {shown.length ? (
          <table className='w-full min-w-[820px] text-left text-sm'>
            <thead className='border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500'>
              <tr>
                <th className='px-4 py-3 font-medium'>Product</th>
                <th className='px-3 py-3 font-medium'>Price</th>
                <th className='px-3 py-3 font-medium'>Stock at Aloskill</th>
                <th className='px-3 py-3 font-medium'>Status</th>
                <th className='px-4 py-3' />
              </tr>
            </thead>
            <tbody>
              {shown.map(p => (
                <tr key={p.id} className='border-b border-slate-100 align-top last:border-0'>
                  <td className='px-4 py-3'>
                    <div className='flex gap-3'>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.imageUrls[0]} alt='' className='h-14 w-14 shrink-0 rounded-lg border border-slate-100 object-cover' />
                      <div className='min-w-0'>
                        <p className='font-semibold text-slate-900'>{p.title}</p>
                        <p className='text-xs text-slate-500'>{p.category}</p>
                        {p.status === "REJECTED" && p.reviewNote ? (
                          <p className='mt-1 text-xs text-amber-800'>Aloskill: {p.reviewNote}</p>
                        ) : null}
                        {p.pendingChanges ? (
                          <p className='mt-1 text-xs text-sky-700'>
                            Changes waiting for review ({Object.keys(p.pendingChanges).length} field
                            {Object.keys(p.pendingChanges).length > 1 ? "s" : ""}).{" "}
                            <button type='button' onClick={() => void withdraw(p)} className='inline-flex items-center gap-0.5 font-semibold underline'>
                              <Undo2 className='h-3 w-3' /> Withdraw
                            </button>
                          </p>
                        ) : p.changesReviewNote ? (
                          <p className='mt-1 text-xs text-amber-800'>Last change not approved: {p.changesReviewNote}</p>
                        ) : null}
                      </div>
                    </div>
                  </td>
                  <td className='px-3 py-3'>
                    <p className='font-semibold text-slate-900'>{taka(p.approvedPrice ?? p.proposedPrice)}</p>
                    {p.mrp ? <p className='text-xs text-slate-400 line-through'>{taka(p.mrp)}</p> : null}
                    {p.approvedPrice !== null && p.approvedPrice !== p.proposedPrice ? (
                      <p className='text-xs text-slate-500'>You asked {taka(p.proposedPrice)}</p>
                    ) : null}
                  </td>
                  <td className={`px-3 py-3 ${p.status === "APPROVED" && p.stock <= 3 ? "font-semibold text-amber-700" : "text-slate-700"}`}>
                    {p.status === "APPROVED" || p.stock ? p.stock : "—"}
                  </td>
                  <td className='px-3 py-3'>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS[p.status].tone}`}>{STATUS[p.status].label}</span>
                  </td>
                  <td className='px-4 py-3'>
                    <div className='flex justify-end gap-2'>
                      {p.status !== "PENDING" && p.status !== "SUSPENDED" ? (
                        <button
                          type='button'
                          aria-label={`Edit ${p.title}`}
                          onClick={() => {
                            setFormError("");
                            setEditing({ product: p, draft: toDraft(p) });
                          }}
                          className='rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50'
                        >
                          <Pencil className='h-4 w-4' />
                        </button>
                      ) : null}
                      {p.status === "DRAFT" || p.status === "REJECTED" ? (
                        <button
                          type='button'
                          aria-label={`Delete ${p.title}`}
                          onClick={() => void remove(p)}
                          className='rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50'
                        >
                          <Trash2 className='h-4 w-4' />
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </div>

      {editing ? (
        <div className='fixed inset-0 z-[100] flex justify-end bg-black/40' onClick={() => setEditing(null)}>
          <form
            role='dialog'
            aria-modal='true'
            aria-labelledby='product-form-title'
            onSubmit={e => void save("PENDING", e)}
            onClick={e => e.stopPropagation()}
            className='flex h-full w-full max-w-xl flex-col bg-white shadow-2xl'
          >
            <div className='flex items-center justify-between border-b border-slate-100 px-6 py-4'>
              <h2 id='product-form-title' className='text-lg font-bold text-slate-900'>
                {product ? "Edit product" : "Add product"}
              </h2>
              <button type='button' aria-label='Close' onClick={() => setEditing(null)} className='text-slate-400 hover:text-slate-600'>
                <X className='h-5 w-5' />
              </button>
            </div>

            <div className='flex-1 space-y-4 overflow-y-auto px-6 py-5'>
              {product?.status === "APPROVED" ? (
                <p className='rounded-lg bg-sky-50 p-3 text-xs text-sky-800'>
                  This product is on sale. Your changes go to Aloskill for review and the current listing stays on sale until
                  they are approved.
                </p>
              ) : null}
              {formError ? <p className='rounded-lg bg-red-50 p-3 text-sm text-red-700'>{formError}</p> : null}

              <label className='block text-sm font-medium text-slate-700'>
                Product name
                <input className={input} value={editing.draft.title} maxLength={200} onChange={e => set("title", e.target.value)} />
              </label>
              <label className='block text-sm font-medium text-slate-700'>
                Category
                <select className={input} value={editing.draft.category} onChange={e => set("category", e.target.value)}>
                  <option value=''>Choose…</option>
                  {categories.map(c => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                  {editing.draft.category && !categories.some(c => c.name === editing.draft.category) ? (
                    <option value={editing.draft.category}>{editing.draft.category}</option>
                  ) : null}
                </select>
              </label>
              <label className='block text-sm font-medium text-slate-700'>
                Description
                <textarea
                  className={`${input} min-h-32`}
                  value={editing.draft.description}
                  maxLength={20000}
                  onChange={e => set("description", e.target.value)}
                  placeholder='What it is, size, material, age group, what is in the box…'
                />
              </label>

              <div>
                <p className='text-sm font-medium text-slate-700'>Photos (1 to 6)</p>
                <div className='mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4'>
                  {editing.draft.imageUrls.map((url, i) => (
                    <div key={url} className='relative aspect-square overflow-hidden rounded-lg border border-slate-200'>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt={`Photo ${i + 1}`} className='h-full w-full object-cover' />
                      <button
                        type='button'
                        aria-label={`Remove photo ${i + 1}`}
                        onClick={() => set("imageUrls", editing.draft.imageUrls.filter(u => u !== url))}
                        className='absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white'
                      >
                        <X className='h-3 w-3' />
                      </button>
                      {i === 0 ? <span className='absolute bottom-1 left-1 rounded bg-black/60 px-1.5 text-[10px] text-white'>Main</span> : null}
                    </div>
                  ))}
                  {editing.draft.imageUrls.length < 6 ? (
                    <label className='flex aspect-square cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 text-xs text-slate-500 hover:border-orange-400'>
                      {uploading ? <Loader2 className='h-5 w-5 animate-spin' /> : <ImagePlus className='h-5 w-5' />}
                      <span className='mt-1'>{uploading ? "Uploading" : "Add"}</span>
                      <input
                        type='file'
                        accept='image/jpeg,image/png,image/webp'
                        multiple
                        className='sr-only'
                        disabled={uploading}
                        onChange={e => {
                          void addImages(e.target.files);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  ) : null}
                </div>
              </div>

              <div className='grid grid-cols-3 gap-3'>
                <label className='block text-sm font-medium text-slate-700'>
                  Selling price (৳)
                  <input className={input} type='number' min='1' step='0.01' value={editing.draft.price} onChange={e => set("price", e.target.value)} />
                </label>
                <label className='block text-sm font-medium text-slate-700'>
                  MRP (৳, optional)
                  <input className={input} type='number' min='1' step='0.01' value={editing.draft.mrp} onChange={e => set("mrp", e.target.value)} />
                </label>
                <label className='block text-sm font-medium text-slate-700'>
                  Weight (grams)
                  <input className={input} type='number' min='1' step='1' value={editing.draft.weight} onChange={e => set("weight", e.target.value)} />
                </label>
              </div>
              <p className='-mt-2 text-xs text-slate-500'>
                MRP is the printed price; buyers see it crossed out. Aloskill may adjust the final selling price when it approves.
              </p>

              {isBooks(editing.draft.category) ? (
                <div className='grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3'>
                  <label className='block text-sm font-medium text-slate-700'>
                    Author (optional)
                    <input className={input} value={editing.draft.bookAuthor} maxLength={200} onChange={e => set("bookAuthor", e.target.value)} />
                  </label>
                  <label className='block text-sm font-medium text-slate-700'>
                    Publisher (optional)
                    <input className={input} value={editing.draft.bookPublisher} maxLength={200} onChange={e => set("bookPublisher", e.target.value)} />
                  </label>
                  <label className='col-span-2 block text-sm font-medium text-slate-700'>
                    ISBN (optional)
                    <input className={input} value={editing.draft.isbn} maxLength={20} onChange={e => set("isbn", e.target.value)} />
                  </label>
                </div>
              ) : null}
            </div>

            <div className='flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 px-6 py-4'>
              {!canSend && product?.status !== "APPROVED" ? (
                <p className='mr-auto text-xs text-slate-500'>You can send products for review once your shop is approved.</p>
              ) : null}
              {product?.status !== "APPROVED" ? (
                <button
                  type='button'
                  disabled={busy || uploading || locked}
                  onClick={() => void save("DRAFT")}
                  className='rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50'
                >
                  Save draft
                </button>
              ) : null}
              <button
                type='submit'
                disabled={busy || uploading || locked || (!canSend && product?.status !== "APPROVED")}
                className='inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-50'
              >
                {busy ? <Loader2 className='h-4 w-4 animate-spin' /> : null}
                {product?.status === "APPROVED" ? "Send changes for review" : "Send for review"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
