"use client";

import BundleCovers from "@/components/bundles/BundleCovers";
import { apiClient } from "@/lib/api/client";
import { type BundleView, formatTaka, savingsPercent } from "@/lib/bundle/types";
import { Package } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

type ListResponse = { items: BundleView[]; pagination: { page: number; hasMore: boolean; total: number } };

export default function BundlesPage() {
  return (
    <Suspense fallback={<p className='mt-10 text-center text-gray-500'>Loading bundles…</p>}>
      <BundlesList />
    </Suspense>
  );
}

function BundlesList() {
  // ?kind=books shows only e-book bundles (the "Books Bundle Offer" menu item);
  // ?kind=products shows sellers' combo offers of physical products.
  const kindParam = useSearchParams().get("kind");
  const booksOnly = kindParam === "books";
  const productsOnly = kindParam === "products";
  const [bundles, setBundles] = useState<BundleView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  useEffect(() => {
    setPage(1);
    setBundles(null);
  }, [booksOnly, productsOnly]);

  useEffect(() => {
    let stale = false;
    const kind = booksOnly ? "&kind=books" : productsOnly ? "&kind=products" : "";
    void apiClient.get<ListResponse>(`/bundle?page=${page}&limit=24${kind}`).then(r => {
      if (stale) return;
      if (r.success && r.data) {
        const data = r.data;
        setBundles(prev => (page === 1 ? data.items : [...(prev ?? []), ...data.items]));
        setHasMore(data.pagination.hasMore);
      } else setError(r.message ?? "Could not load bundles.");
    });
    return () => {
      stale = true;
    };
  }, [page, booksOnly, productsOnly]);

  return (
    <main className='mx-auto w-full max-w-7xl px-4 py-8 sm:px-6'>
      <h1 className='text-2xl font-bold text-gray-900 sm:text-3xl'>{booksOnly ? "Books Bundle Offers" : productsOnly ? "Combo Offers" : "Bundles"}</h1>
      <p className='mt-1 text-gray-600'>
        {booksOnly
          ? "Sets of e-books from one writer, together for less."
          : productsOnly
            ? "Stationery, books and learning tools from one shop, together for less. Shipped by Aloskill."
            : "Courses, e-books and product combos, together for less."}
      </p>
      <div className='mt-4 flex gap-2 text-sm'>
        <Link
          href='/bundles'
          className={`rounded-full px-3 py-1 font-medium ${booksOnly || productsOnly ? "bg-gray-100 text-gray-700 hover:bg-gray-200" : "bg-orange-500 text-white"}`}
        >
          All bundles
        </Link>
        <Link
          href='/bundles?kind=books'
          className={`rounded-full px-3 py-1 font-medium ${booksOnly ? "bg-orange-500 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"}`}
        >
          Book bundles
        </Link>
        <Link
          href='/bundles?kind=products'
          className={`rounded-full px-3 py-1 font-medium ${productsOnly ? "bg-orange-500 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"}`}
        >
          Product combos
        </Link>
      </div>

      {error && <p className='mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700'>{error}</p>}
      {!bundles && !error && <p className='mt-10 text-center text-gray-500'>Loading bundles…</p>}
      {bundles?.length === 0 && (
        <div className='mt-10 flex flex-col items-center gap-2 text-center text-gray-500'>
          <Package size={36} className='text-gray-300' />
          <p>
            {booksOnly
              ? "No book bundles are on offer right now."
              : productsOnly
                ? "No product combos are on offer right now."
                : "No bundles are on offer right now."}
          </p>
        </div>
      )}

      <div className='mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3'>
        {bundles?.map(b => (
          <Link
            key={b.id}
            href={`/bundles/${b.slug}`}
            className='group flex flex-col overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm transition hover:shadow-md'
          >
            <BundleCovers items={b.items} />
            <div className='flex flex-1 flex-col p-4'>
              <h2 className='font-semibold text-gray-900 group-hover:text-orange-600'>{b.title}</h2>
              {b.instructorName && (
                <p className='text-sm text-gray-500'>
                  {b.kind === "products" ? "Sold by" : "by"} {b.instructorName}
                </p>
              )}
              <p className='mt-1 text-sm text-gray-600'>
                {b.kind === "products"
                  ? b.items.map(i => `${i.quantity && i.quantity > 1 ? `${i.quantity} × ` : ""}${i.title}`).join(", ")
                  : `${b.items.length} items: ${b.items.filter(i => i.type === "course").length} courses, ${
                      b.items.filter(i => i.type === "ebook").length
                    } e-books`}
              </p>
              <div className='mt-auto flex items-end justify-between pt-3'>
                <div>
                  <span className='text-lg font-bold text-gray-900'>{formatTaka(b.price)}</span>
                  {b.savings > 0 && (
                    <span className='ml-2 text-sm text-gray-400 line-through'>{formatTaka(b.regularTotal)}</span>
                  )}
                </div>
                {b.savings > 0 && (
                  <span className='rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700'>
                    Save {savingsPercent(b)}%
                  </span>
                )}
              </div>
            </div>
          </Link>
        ))}
      </div>

      {hasMore && (
        <div className='mt-8 text-center'>
          <button
            type='button'
            onClick={() => setPage(p => p + 1)}
            className='rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50'
          >
            Show more
          </button>
        </div>
      )}
    </main>
  );
}
