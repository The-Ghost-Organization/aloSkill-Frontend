"use client";

import FadeSlider from "@/components/slider/FadeSlider";
import { creatorHref, usePublicCreators } from "@/lib/creators/usePublicCreators";
import { GraduationCap } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

/** How many instructors take turns in the advert. */
const SLIDE_COUNT = 8;

/** Right-sidebar advert: instructor photos shown one after another, each linking to their page. */
export function CreatorAdSlider() {
  const creators = usePublicCreators(SLIDE_COUNT);

  if (creators === null) {
    return <div className='h-56 rounded-xl bg-gray-100 animate-pulse' />;
  }

  if (creators.length === 0) {
    return (
      <Link
        href='/auth/creator-signup'
        className='flex h-56 flex-col items-center justify-center gap-2 rounded-xl bg-linear-to-br from-blue-100 to-blue-50 p-4 text-center shadow-md'
      >
        <GraduationCap className='h-10 w-10 text-blue-500' />
        <span className='text-sm font-semibold text-navy'>Become an Instructor or Writer</span>
      </Link>
    );
  }

  return (
    <div className='relative h-56 overflow-hidden rounded-xl shadow-md'>
      <FadeSlider
        slides={creators.map(creator => (
          <Link
            key={creator.id}
            href={creatorHref(creator) as never}
            className='relative block h-full w-full'
          >
            {creator.avatarUrl ? (
              <Image
                src={creator.avatarUrl}
                alt={creator.displayName}
                fill
                sizes='224px'
                className='object-cover'
              />
            ) : (
              <span className='flex h-full w-full items-center justify-center bg-linear-to-br from-blue-200 to-purple-200 text-5xl font-black text-white'>
                {creator.displayName.charAt(0).toUpperCase()}
              </span>
            )}
            <span className='absolute inset-x-0 bottom-0 bg-linear-to-t from-black/75 to-transparent px-3 pb-7 pt-10 text-white'>
              <span className='block text-[10px] font-semibold uppercase tracking-wider text-orange-200'>
                Meet the instructor
              </span>
              <span className='block truncate text-sm font-bold'>{creator.displayName}</span>
              {creator.headline && <span className='block truncate text-[11px] text-white/80'>{creator.headline}</span>}
            </span>
          </Link>
        ))}
        autoplay
        autoplayInterval={3500}
        loop
        showArrows
        showDots
        className='h-full w-full'
      />
    </div>
  );
}
