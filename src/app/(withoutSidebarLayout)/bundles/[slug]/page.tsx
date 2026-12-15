"use client";

/* eslint-disable @next/next/no-img-element */
import BundleCovers from "@/components/bundles/BundleCovers";
import { apiClient } from "@/lib/api/client";
import { type BundleView, formatTaka, savingsPercent } from "@/lib/bundle/types";
import { BookOpen, PlayCircle } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function BundleDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const [bundle, setBundle] = useState<BundleView | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stale = false;
    void apiClient.get<BundleView>(`/bundle/${encodeURIComponent(slug)}`).then(r => {
      if (stale) return;
      if (r.success && r.data) setBundle(r.data);
      else setError(r.message ?? "This bundle is not available.");
    });
    return () => {
      stale = true;
    };
  }, [slug]);

  if (error) {
    return (
      <main className='mx-auto max-w-3xl px-4 py-16 text-center'>
        <p className='text-gray-700'>{error}</p>
        <Link href='/bundles' className='mt-4 inline-block font-semibold text-orange-600'>
          See all bundles
        </Link>
      </main>
    );
  }
  if (!bundle) return <p className='py-16 text-center text-gray-500'>Loading bundle…</p>;

  return (
    <main className='mx-auto grid w-full max-w-6xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[1fr_340px]'>
      <section>
        <Link href='/bundles' className='text-sm text-gray-500 hover:text-orange-600'>
          ← All bundles
        </Link>
        <h1 className='mt-2 text-2xl font-bold text-gray-900 sm:text-3xl'>{bundle.title}</h1>
        {bundle.instructorName && (
          <p className='mt-1 text-gray-600'>
            {bundle.kind === "products" ? "Sold by" : "by"} {bundle.instructorName}
          </p>
        )}
        {bundle.description && <p className='mt-4 whitespace-pre-line text-gray-700'>{bundle.description}</p>}

        <h2 className='mt-8 text-lg font-semibold text-gray-900'>What you get ({bundle.items.length} items)</h2>
        <ul className='mt-3 divide-y divide-gray-100 rounded-xl border border-gray-100 bg-white'>
          {bundle.items.map(item => (
            <li key={`${item.type}-${item.id}`} className='flex items-center gap-3 p-3'>
              <div className='flex h-12 w-20 shrink-0 items-center justify-center overflow-hidden rounded bg-gray-100 text-gray-400'>
                {item.image ? (
                  <img src={item.image} alt='' className='h-full w-full object-cover' />
                ) : item.type === "course" ? (
                  <PlayCircle size={20} />
                ) : (
                  <BookOpen size={20} />
                )}
              </div>
              <div className='min-w-0 flex-1'>
                <Link
                  href={
                    item.type === "course"
                      ? `/courses/${item.id}`
                      : item.type === "product"
                        ? `/products/${item.id}`
                        : `/books/${item.id}`
                  }
                  className='line-clamp-2 font-medium text-gray-900 hover:text-orange-600'
                >
                  {item.title}
                </Link>
                <p className='text-xs text-gray-500'>
                  {item.type === "course"
                    ? "Course"
                    : item.type === "product"
                      ? `Product${item.quantity && item.quantity > 1 ? ` · ${item.quantity} pieces` : ""}`
                      : "E-book"}
                </p>
              </div>
              {item.price !== null && <span className='text-sm text-gray-500'>{formatTaka(item.price)}</span>}
            </li>
          ))}
        </ul>
      </section>

      <aside className='h-fit overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm lg:sticky lg:top-24'>
        <BundleCovers items={bundle.items} />
        <div className='p-5'>
          <div className='text-3xl font-bold text-gray-900'>{formatTaka(bundle.price)}</div>
          {bundle.savings > 0 && (
            <p className='mt-1 text-sm text-gray-600'>
              <span className='line-through'>{formatTaka(bundle.regularTotal)}</span>{" "}
              <span className='font-semibold text-emerald-700'>
                Save {formatTaka(bundle.savings)} ({savingsPercent(bundle)}%)
              </span>
            </p>
          )}
          <button
            type='button'
            onClick={() => router.push(`/checkout?bundleId=${bundle.id}`)}
            className='mt-4 w-full rounded-lg bg-orange-500 py-3 font-semibold text-white hover:bg-orange-600'
          >
            {bundle.kind === "products" ? "Buy combo" : "Buy bundle"}
          </button>
          <p className='mt-3 text-xs text-gray-500'>
            {bundle.kind === "products"
              ? "Every item in this combo is packed and delivered together by Aloskill. Delivery charge is added at checkout."
              : "You get every course and e-book in this bundle. If you already own one of them, buy the others separately instead."}
          </p>
        </div>
      </aside>
    </main>
  );
}
