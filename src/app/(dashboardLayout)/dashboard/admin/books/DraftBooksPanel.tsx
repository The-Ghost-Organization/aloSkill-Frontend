"use client";

import { AlertCircle, CheckCircle2, FileEdit, Loader, Send } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Badge } from "../Components";
import { publishDraftBook } from "./action";
import type { DraftBook } from "./books.types";

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Dhaka",
});

/**
 * Books saved with "Save Draft" in the admin form. They are not for sale, so
 * they are kept out of the inventory table and its totals.
 */
export default function DraftBooksPanel({ drafts }: { drafts: DraftBook[] }) {
  const router = useRouter();
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [workingId, setWorkingId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [published, setPublished] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  if (drafts.length === 0) return null;

  const publish = (book: DraftBook) => {
    setWorkingId(book.id);
    setErrors(current => ({ ...current, [book.id]: "" }));
    startTransition(async () => {
      try {
        const result = await publishDraftBook(book.id);
        if (!result.success) {
          setErrors(current => ({
            ...current,
            [book.id]: result.message || "The book could not be published. Please try again.",
          }));
          return;
        }
        setPublished(book.title);
        setConfirmId(null);
        router.refresh();
      } catch {
        setErrors(current => ({
          ...current,
          [book.id]: "The book could not be published. Check your connection and try again.",
        }));
      } finally {
        setWorkingId(null);
      }
    });
  };

  return (
    <section
      aria-labelledby='draft-books-heading'
      className='mb-5 overflow-hidden rounded border border-slate-800'
    >
      <header className='flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-4 py-3'>
        <div>
          <h2
            id='draft-books-heading'
            className='text-sm font-semibold text-slate-100'
          >
            Draft books ({drafts.length})
          </h2>
          <p className='text-xs text-slate-500'>
            Not in the store yet. Edit a draft, or publish it to make it available to buy.
          </p>
        </div>
      </header>

      {published && (
        <p
          role='status'
          className='flex items-center gap-2 border-b border-slate-800 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-300'
        >
          <CheckCircle2 size={14} /> “{published}” is now published in the store.
        </p>
      )}

      <ul className='divide-y divide-slate-800'>
        {drafts.map(book => {
          const working = workingId === book.id;
          const error = errors[book.id];
          return (
            <li
              key={book.id}
              className='flex flex-wrap items-center gap-4 px-4 py-3'
            >
              <div className='relative h-16 w-11 shrink-0 overflow-hidden rounded bg-slate-800'>
                {book.coverImage ? (
                  <Image
                    src={book.coverImage}
                    alt=''
                    fill
                    sizes='44px'
                    unoptimized
                    className='object-cover'
                  />
                ) : null}
              </div>
              <div className='min-w-0 flex-1'>
                <p
                  className='truncate text-sm font-semibold text-slate-100'
                  title={book.title}
                >
                  {book.title}
                </p>
                <p className='truncate text-xs text-slate-400'>{book.author}</p>
                <div className='mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500'>
                  <Badge
                    variant='orange'
                    fontSize='9'
                  >
                    DRAFT
                  </Badge>
                  {book.category?.name && <span>{book.category.name}</span>}
                  <span>Last saved {dateFormat.format(new Date(book.updatedAt))}</span>
                </div>
                {error && (
                  <p
                    role='alert'
                    className='mt-2 flex items-start gap-1.5 text-xs text-red-400'
                  >
                    <AlertCircle
                      size={13}
                      className='mt-0.5 shrink-0'
                    />
                    {error}
                  </p>
                )}
              </div>
              <div className='flex shrink-0 items-center gap-2'>
                <Link
                  href={`/dashboard/admin/books/upload-books?editBookid=${book.id}`}
                  className='inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white'
                >
                  <FileEdit size={13} /> Edit
                </Link>
                {confirmId === book.id ? (
                  <>
                    <button
                      type='button'
                      disabled={working}
                      onClick={() => publish(book)}
                      className='inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60'
                    >
                      {working ? (
                        <Loader
                          size={13}
                          className='animate-spin'
                        />
                      ) : (
                        <CheckCircle2 size={13} />
                      )}
                      {working ? "Publishing…" : "Yes, publish"}
                    </button>
                    <button
                      type='button'
                      disabled={working}
                      onClick={() => setConfirmId(null)}
                      className='rounded-lg px-2 py-1.5 text-xs text-slate-400 hover:text-white disabled:opacity-60'
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type='button'
                    onClick={() => {
                      setPublished(null);
                      setConfirmId(book.id);
                    }}
                    className='inline-flex items-center gap-1.5 rounded-lg bg-linear-to-r from-orange to-orange-dark px-3 py-1.5 text-xs font-semibold text-white'
                  >
                    <Send size={13} /> Publish
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
