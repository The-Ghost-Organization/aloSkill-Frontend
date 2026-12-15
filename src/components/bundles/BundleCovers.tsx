/* eslint-disable @next/next/no-img-element */
import { BookOpen, Package, PlayCircle } from "lucide-react";
import type { BundleItemView } from "@/lib/bundle/types";

/** Up to four item covers in a grid, used as the bundle's picture. */
export default function BundleCovers({ items, className = "" }: { items: BundleItemView[]; className?: string }) {
  const shown = items.slice(0, 4);
  return (
    <div className={`grid grid-cols-2 gap-0.5 overflow-hidden bg-gray-100 ${className}`}>
      {shown.map(item => (
        <div key={`${item.type}-${item.id}`} className='relative aspect-video bg-gray-200'>
          {item.image ? (
            <img src={item.image} alt='' className='h-full w-full object-cover' loading='lazy' />
          ) : (
            <div className='flex h-full w-full items-center justify-center text-gray-400'>
              {item.type === "course" ? <PlayCircle size={22} /> : item.type === "product" ? <Package size={22} /> : <BookOpen size={22} />}
            </div>
          )}
          {item.quantity && item.quantity > 1 ? (
            <span className='absolute bottom-1 right-1 rounded bg-black/65 px-1.5 text-[11px] font-semibold text-white'>×{item.quantity}</span>
          ) : null}
        </div>
      ))}
    </div>
  );
}
