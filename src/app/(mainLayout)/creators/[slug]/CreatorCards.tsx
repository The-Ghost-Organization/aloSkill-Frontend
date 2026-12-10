import type { CreatorBook, CreatorCourse, CreatorProduct, CreatorReview } from "@/lib/api/creator";
import { BookOpen, GraduationCap, Package, Star, UserRound } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

const taka = (value: number | null | undefined) =>
  value === null || value === undefined ? null : `৳${Math.round(value).toLocaleString("en-BD")}`;

const lowest = (...values: (number | null)[]) => {
  const prices = values.filter((value): value is number => typeof value === "number" && value > 0);
  return prices.length ? Math.min(...prices) : null;
};

export function CourseCard({ course }: { course: CreatorCourse }) {
  const price = course.isDiscountActive && course.discountPrice ? course.discountPrice : course.originalPrice;
  const struck = course.isDiscountActive && course.discountPrice ? course.originalPrice : null;
  return (
    <Link
      href={`/courses/${course.id}`}
      className='group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-md'
    >
      <div className='relative aspect-video bg-slate-100'>
        {course.thumbnailUrl ? (
          <Image src={course.thumbnailUrl} alt='' fill sizes='(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw' className='object-cover' />
        ) : (
          <div className='flex h-full items-center justify-center'>
            <GraduationCap className='h-10 w-10 text-slate-300' aria-hidden='true' />
          </div>
        )}
      </div>
      <div className='flex flex-1 flex-col p-4'>
        <p className='text-[11px] font-semibold uppercase tracking-wider text-blue-600'>{course.category ?? "Course"}</p>
        <h3 className='mt-1 line-clamp-2 font-bold text-slate-900 group-hover:text-orange-600'>{course.title}</h3>
        <div className='mt-auto flex flex-wrap items-end justify-between gap-x-3 gap-y-1 pt-3 text-sm text-slate-500'>
          <span className='flex items-center gap-1 whitespace-nowrap'>
            {course.ratingCount > 0 && (
              <>
                <Star className='h-3.5 w-3.5 fill-amber-400 text-amber-400' aria-hidden='true' />
                {Number(course.ratingAverage ?? 0).toFixed(1)} ·
              </>
            )}{" "}
            {course.enrollmentCount.toLocaleString("en-BD")} students
          </span>
          <span className='whitespace-nowrap font-bold text-slate-900'>
            {struck && <s className='mr-1 text-xs font-normal text-slate-400'>{taka(struck)}</s>}
            {price ? taka(price) : "Free"}
          </span>
        </div>
      </div>
    </Link>
  );
}

export function BookCard({ book }: { book: CreatorBook }) {
  const price = lowest(book.digitalSalePrice ?? book.digitalRegularPrice, book.physicalSalePrice ?? book.physicalRegularPrice);
  return (
    <Link
      href={`/books/${book.id}`}
      className='group flex gap-4 rounded-2xl border border-slate-200 bg-white p-3 transition hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-md'
    >
      <div className='relative h-36 w-24 shrink-0 overflow-hidden rounded-lg bg-slate-100'>
        {book.coverImage ? (
          <Image src={book.coverImage} alt='' fill sizes='96px' className='object-cover' />
        ) : (
          <BookOpen className='m-auto h-8 w-8 text-slate-300' aria-hidden='true' />
        )}
      </div>
      <div className='flex min-w-0 flex-1 flex-col'>
        <span
          className={`w-fit rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
            book.role === "AUTHOR" ? "bg-orange-100 text-orange-700" : "bg-slate-100 text-slate-600"
          }`}
        >
          {book.role === "AUTHOR" ? "Author" : "Publisher"}
        </span>
        <h3 className='mt-1 line-clamp-2 break-words font-bold text-slate-900 group-hover:text-orange-600'>{book.title}</h3>
        <p className='mt-0.5 truncate text-xs text-slate-500'>{book.author}</p>
        <p className='mt-0.5 text-xs text-slate-400'>{book.formats.map(format => (format === "E_BOOK" ? "E-book" : "Print")).join(" · ")}</p>
        <p className='mt-auto pt-2 text-sm font-bold text-slate-900'>{price ? `From ${taka(price)}` : ""}</p>
      </div>
    </Link>
  );
}

export function ProductCard({ product }: { product: CreatorProduct }) {
  return (
    <Link
      href={`/products/${product.id}`}
      className='group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-md'
    >
      <div className='relative aspect-square bg-slate-100'>
        {product.imageUrl ? (
          <Image src={product.imageUrl} alt='' fill sizes='(min-width: 1024px) 25vw, 50vw' className='object-cover' />
        ) : (
          <div className='flex h-full items-center justify-center'>
            <Package className='h-10 w-10 text-slate-300' aria-hidden='true' />
          </div>
        )}
      </div>
      <div className='flex flex-1 flex-col p-4'>
        <p className='text-[11px] font-semibold uppercase tracking-wider text-emerald-600'>{product.category}</p>
        <h3 className='mt-1 line-clamp-2 font-bold text-slate-900 group-hover:text-orange-600'>{product.title}</h3>
        <div className='mt-auto flex items-center justify-between pt-3 text-sm'>
          <span className={product.inStock ? "text-emerald-600" : "text-slate-400"}>{product.inStock ? "In stock" : "Out of stock"}</span>
          <span className='font-bold text-slate-900'>{taka(product.price)}</span>
        </div>
      </div>
    </Link>
  );
}

export function ReviewCard({ review }: { review: CreatorReview }) {
  const href = review.item
    ? review.item.type === "COURSE"
      ? `/courses/${review.item.id}`
      : `/books/${review.item.id}`
    : null;
  return (
    <article className='rounded-2xl border border-slate-200 bg-white p-5'>
      <header className='flex items-center gap-3'>
        <div className='relative h-10 w-10 shrink-0 overflow-hidden rounded-full bg-orange-100'>
          {review.reviewerAvatarUrl ? (
            <Image src={review.reviewerAvatarUrl} alt='' fill sizes='40px' className='object-cover' />
          ) : (
            <UserRound className='m-2 h-6 w-6 text-orange-500' aria-hidden='true' />
          )}
        </div>
        <div className='min-w-0 flex-1'>
          <p className='truncate font-semibold text-slate-900'>{review.reviewer}</p>
          <p className='text-xs text-slate-400'>
            {new Date(review.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
          </p>
        </div>
        <span className='flex items-center gap-0.5' aria-label={`${review.rating} out of 5 stars`}>
          {[1, 2, 3, 4, 5].map(star => (
            <Star
              key={star}
              aria-hidden='true'
              className={`h-4 w-4 ${star <= review.rating ? "fill-amber-400 text-amber-400" : "text-slate-200"}`}
            />
          ))}
        </span>
      </header>
      {review.title && <h3 className='mt-3 font-semibold text-slate-900'>{review.title}</h3>}
      {review.body && <p className='mt-1 whitespace-pre-line text-sm leading-6 text-slate-600'>{review.body}</p>}
      {review.item && href && (
        <p className='mt-3 text-xs text-slate-500'>
          On {review.item.type === "COURSE" ? "course" : "book"}{" "}
          <Link href={href} className='font-semibold text-orange-600 hover:underline'>
            {review.item.title}
          </Link>
        </p>
      )}
    </article>
  );
}

export function EmptyState({ text }: { text: string }) {
  return <div className='rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500'>{text}</div>;
}
