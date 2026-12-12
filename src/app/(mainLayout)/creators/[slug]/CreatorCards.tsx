import type { CreatorBook, CreatorCourse, CreatorProduct, CreatorReview } from "@/lib/api/creator";
import {
  ArrowRight,
  BookOpen,
  GraduationCap,
  Layers,
  Package,
  Star,
  UserRound,
  Users,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export const taka = (value: number | null | undefined) =>
  value === null || value === undefined ? null : `৳${Math.round(value).toLocaleString("en-BD")}`;

const LEVEL_LABEL: Record<string, string> = {
  BEGINNER: "Beginner",
  INTERMEDIATE: "Intermediate",
  ADVANCED: "Advanced",
  EXPERT: "Expert",
};
const LANGUAGE_LABEL: Record<string, string> = { BANGLA: "Bangla", ENGLISH: "English" };

/** The price a buyer pays now, and the struck-through price when on sale. */
function bookPrice(book: CreatorBook) {
  const options = [
    { now: book.physicalSalePrice ?? book.physicalRegularPrice, was: book.physicalRegularPrice },
    { now: book.digitalSalePrice ?? book.digitalRegularPrice, was: book.digitalRegularPrice },
  ].filter(
    (option): option is { now: number; was: number | null } =>
      typeof option.now === "number" && option.now > 0
  );
  if (!options.length) return null;
  const best = options.reduce((low, option) => (option.now < low.now ? option : low));
  return {
    now: best.now,
    was: best.was && best.was > best.now ? best.was : null,
    from: options.length > 1,
  };
}

const formatLabel = (format: string) => (format === "E_BOOK" ? "E-book" : "Print book");

export function Stars({ rating, size = "h-4 w-4" }: { rating: number; size?: string }) {
  return (
    <span
      className='flex items-center gap-0.5'
      role='img'
      aria-label={`${rating.toFixed(1)} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map(star => (
        <Star
          key={star}
          aria-hidden='true'
          className={`${size} ${star <= Math.round(rating) ? "fill-amber-400 text-amber-400" : "fill-slate-100 text-slate-200"}`}
        />
      ))}
    </span>
  );
}

export function CourseCard({ course }: { course: CreatorCourse }) {
  const onSale =
    course.isDiscountActive &&
    course.discountPrice !== null &&
    course.discountPrice < (course.originalPrice ?? 0);
  const price = onSale ? course.discountPrice : course.originalPrice;
  const meta = [
    LEVEL_LABEL[course.level] ?? null,
    course.moduleCount
      ? `${course.moduleCount} ${course.moduleCount === 1 ? "module" : "modules"}`
      : null,
    course.language ? (LANGUAGE_LABEL[course.language] ?? null) : null,
  ].filter(Boolean);

  return (
    <article className='group relative flex flex-col overflow-hidden rounded-[18px] border border-[#ece6dc] bg-white transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-orange/5'>
      <div className='relative m-3 mb-0 aspect-video overflow-hidden rounded-xl bg-orange/10'>
        {course.thumbnailUrl ? (
          <Image
            src={course.thumbnailUrl}
            alt=''
            fill
            sizes='(min-width: 1024px) 320px, (min-width: 640px) 50vw, 100vw'
            className='object-cover transition duration-300 group-hover:scale-[1.03]'
          />
        ) : (
          <div className='flex h-full items-center justify-center'>
            <GraduationCap
              className='h-10 w-10 text-orange/60'
              aria-hidden='true'
            />
          </div>
        )}
        {course.category && (
          <span className='absolute left-2.5 top-2.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 shadow-sm'>
            {course.category}
          </span>
        )}
      </div>
      <div className='flex flex-1 flex-col gap-2 p-5 pt-4'>
        <h3 className='line-clamp-2 text-lg font-bold leading-snug text-slate-900'>
          {/* The whole card is clickable through this link's ::after overlay. */}
          <Link
            href={`/courses/${course.id}`}
            className='after:absolute after:inset-0 focus-visible:outline-none'
          >
            {course.title}
          </Link>
        </h3>
        {course.summary && (
          <p className='line-clamp-2 text-sm leading-6 text-slate-500'>{course.summary}</p>
        )}
        {meta.length > 0 && (
          <p className='flex items-center gap-1.5 text-xs font-medium text-slate-500'>
            <Layers
              className='h-3.5 w-3.5'
              aria-hidden='true'
            />
            {meta.join(" · ")}
          </p>
        )}
        <div className='mt-auto flex items-center justify-between gap-3 border-t border-[#f1ece4] pt-3 text-sm'>
          <span className='flex items-center gap-3 text-slate-500'>
            {course.ratingCount > 0 && (
              <span className='flex items-center gap-1 font-semibold text-slate-700'>
                <Star
                  className='h-3.5 w-3.5 fill-amber-400 text-amber-400'
                  aria-hidden='true'
                />
                {Number(course.ratingAverage ?? 0).toFixed(1)}
              </span>
            )}
            {course.enrollmentCount > 0 && (
              <span className='flex items-center gap-1'>
                <Users
                  className='h-3.5 w-3.5'
                  aria-hidden='true'
                />
                {course.enrollmentCount.toLocaleString("en-BD")}
              </span>
            )}
          </span>
          <span className='whitespace-nowrap text-base font-extrabold text-emerald-600'>
            {onSale && (
              <s className='mr-1.5 text-xs font-medium text-slate-400'>
                {taka(course.originalPrice)}
              </s>
            )}
            {price ? taka(price) : "Free"}
          </span>
        </div>
        <span className='inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-orange px-4 py-2.5 text-sm font-bold text-white transition group-hover:bg-orange-dark'>
          View course{" "}
          <ArrowRight
            className='h-4 w-4'
            aria-hidden='true'
          />
        </span>
      </div>
    </article>
  );
}

export function BookCard({ book, compact = false }: { book: CreatorBook; compact?: boolean }) {
  const price = bookPrice(book);
  const hasPrint = book.formats.some(format => format !== "E_BOOK");
  const details = [
    book.role === "AUTHOR" ? `by ${book.author}` : `Published by ${book.publisher || book.author}`,
    ...book.formats.map(formatLabel),
  ];
  if (book.pages) details.push(`${book.pages} pages`);

  return (
    <article
      className={`group relative grid items-center gap-5 rounded-[18px] border border-[#ece6dc] bg-white p-5 transition hover:shadow-lg hover:shadow-orange/5 ${
        compact
          ? "grid-cols-[96px_1fr]"
          : "grid-cols-[110px_1fr] sm:grid-cols-[150px_1fr] sm:gap-6 sm:p-6"
      }`}
    >
      <div className='relative aspect-[2/3] overflow-hidden rounded-[10px] bg-linear-to-br from-[#264653] to-[#2a9d8f] shadow-md'>
        {book.coverImage ? (
          <Image
            src={book.coverImage}
            alt=''
            fill
            sizes='150px'
            className='object-cover'
          />
        ) : (
          <div className='flex h-full flex-col items-center justify-center gap-2 p-3 text-center text-sm font-bold text-white'>
            <BookOpen
              className='h-6 w-6 opacity-80'
              aria-hidden='true'
            />
            <span className='line-clamp-4'>{book.title}</span>
          </div>
        )}
      </div>
      <div className='min-w-0'>
        <span
          className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
            book.role === "AUTHOR" ? "bg-orange/10 text-orange-dark" : "bg-slate-100 text-slate-600"
          }`}
        >
          {book.role === "AUTHOR" ? "Written by me" : "Published by me"}
        </span>
        <h3
          className={`mt-2 line-clamp-2 break-words font-extrabold leading-snug text-slate-900 ${compact ? "text-base" : "text-xl"}`}
        >
          <Link
            href={`/books/${book.id}`}
            className='after:absolute after:inset-0 focus-visible:outline-none'
          >
            {book.title}
          </Link>
        </h3>
        <p className='mt-1 text-sm text-slate-500'>{details.join(" · ")}</p>
        {!compact && book.summary && (
          <p className='mt-3 line-clamp-3 text-sm leading-6 text-slate-600'>{book.summary}</p>
        )}
        {price && (
          <p
            className={`font-extrabold text-emerald-600 ${compact ? "mt-2 text-base" : "mt-3 text-2xl"}`}
          >
            {price.from && <span className='mr-1 text-xs font-semibold text-slate-500'>From</span>}
            {taka(price.now)}
            {price.was && (
              <s className='ml-2 text-sm font-medium text-slate-400'>{taka(price.was)}</s>
            )}
          </p>
        )}
        {!compact && (
          <>
            <span className='mt-4 inline-flex items-center gap-1.5 rounded-[10px] bg-orange px-4 py-2.5 text-sm font-bold text-white transition group-hover:bg-orange-dark'>
              {price ? "View and buy" : "View book"}{" "}
              <ArrowRight
                className='h-4 w-4'
                aria-hidden='true'
              />
            </span>
            {hasPrint && price && (
              <p className='mt-2.5 text-xs text-slate-500'>
                Shipping and delivery details are shown at checkout.
              </p>
            )}
          </>
        )}
      </div>
    </article>
  );
}

export function ProductCard({ product }: { product: CreatorProduct }) {
  return (
    <article className='group relative flex flex-col overflow-hidden rounded-[18px] border border-[#ece6dc] bg-white transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-orange/5'>
      <div className='relative m-3 mb-0 aspect-square overflow-hidden rounded-xl bg-slate-50'>
        {product.imageUrl ? (
          <Image
            src={product.imageUrl}
            alt=''
            fill
            sizes='(min-width: 1024px) 240px, 50vw'
            className='object-cover'
          />
        ) : (
          <div className='flex h-full items-center justify-center'>
            <Package
              className='h-10 w-10 text-slate-300'
              aria-hidden='true'
            />
          </div>
        )}
      </div>
      <div className='flex flex-1 flex-col p-4'>
        <p className='text-[11px] font-bold uppercase tracking-wider text-emerald-600'>
          {product.category}
        </p>
        <h3 className='mt-1 line-clamp-2 font-bold text-slate-900'>
          <Link
            href={`/products/${product.id}`}
            className='after:absolute after:inset-0 focus-visible:outline-none'
          >
            {product.title}
          </Link>
        </h3>
        <div className='mt-auto flex items-center justify-between gap-2 pt-3 text-sm'>
          <span className={product.inStock ? "text-emerald-600" : "text-slate-400"}>
            {product.inStock ? "In stock" : "Out of stock"}
          </span>
          <span className='font-extrabold text-slate-900'>{taka(product.price)}</span>
        </div>
      </div>
    </article>
  );
}

export function ReviewCard({ review }: { review: CreatorReview }) {
  const href = review.item
    ? review.item.type === "COURSE"
      ? `/courses/${review.item.id}`
      : `/books/${review.item.id}`
    : null;
  return (
    <article className='rounded-[18px] border border-[#ece6dc] bg-white p-5 sm:p-6'>
      <header className='flex items-start gap-3'>
        <div className='relative h-11 w-11 shrink-0 overflow-hidden rounded-full bg-orange/10'>
          {review.reviewerAvatarUrl ? (
            <Image
              src={review.reviewerAvatarUrl}
              alt=''
              fill
              sizes='44px'
              className='object-cover'
            />
          ) : (
            <UserRound
              className='m-2.5 h-6 w-6 text-orange'
              aria-hidden='true'
            />
          )}
        </div>
        <div className='min-w-0 flex-1'>
          <p className='truncate font-bold text-slate-900'>{review.reviewer}</p>
          <div className='mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1'>
            <Stars
              rating={review.rating}
              size='h-3.5 w-3.5'
            />
            <time
              dateTime={review.createdAt}
              className='text-xs text-slate-400'
            >
              {new Date(review.createdAt).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </time>
          </div>
        </div>
      </header>
      {review.title && <h3 className='mt-3 font-semibold text-slate-900'>{review.title}</h3>}
      {review.body && (
        <p className='mt-1.5 whitespace-pre-line text-sm leading-6 text-slate-600'>{review.body}</p>
      )}
      {review.item && href && (
        <p className='mt-3 text-xs text-slate-500'>
          On {review.item.type === "COURSE" ? "the course" : "the book"}{" "}
          <Link
            href={href}
            className='font-semibold text-orange-dark hover:underline'
          >
            {review.item.title}
          </Link>
        </p>
      )}
    </article>
  );
}

export function EmptyState({
  title,
  text,
  action,
}: {
  title?: string;
  text: string;
  action?: React.ReactNode;
}) {
  return (
    <div className='rounded-[18px] border-2 border-dashed border-[#ece6dc] bg-white px-6 py-10 text-center'>
      {title && <p className='font-bold text-slate-800'>{title}</p>}
      <p className={`text-sm text-slate-500 ${title ? "mt-1" : ""}`}>{text}</p>
      {action && <div className='mt-5 flex justify-center'>{action}</div>}
    </div>
  );
}
