"use client";

import { Flag, RotateCcw, Search, Trash2, Undo2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiClient } from "@/lib/api/client";
import {
  buttonClass,
  cardClass,
  EmptyRow,
  FilterSelect,
  formatDateTime,
  inputClass,
  Notice,
  Pager,
  type Pagination,
  StatTile,
  toQuery,
  useDebounced,
} from "../AdminUi";
import { Avatar, Badge, SectionHeader } from "../Components";

type ReviewStatus = "VISIBLE" | "FLAGGED" | "DELETED";
type AdminReview = {
  id: string;
  rating: number;
  title: string | null;
  body: string | null;
  createdAt: string;
  status: ReviewStatus;
  target: { type: "COURSE" | "BOOK"; id: string; title: string } | null;
  author: { id: string; email: string; name: string; avatarUrl: string | null };
};
type ReviewList = {
  items: AdminReview[];
  summary: { visible: number; flagged: number; deleted: number; averageRating: number };
  pagination: Pagination;
};
type Action = "flag" | "unflag" | "delete" | "restore";

const TYPE_OPTIONS = [
  ["all", "All"],
  ["course", "Courses"],
  ["book", "Books"],
] as const;
const STATUS_OPTIONS = [
  ["all", "All"],
  ["visible", "Visible"],
  ["flagged", "Flagged (hidden)"],
  ["deleted", "Deleted"],
] as const;
const RATING_OPTIONS = [
  ["", "Any rating"],
  ["5", "5 stars"],
  ["4", "4 stars"],
  ["3", "3 stars"],
  ["2", "2 stars"],
  ["1", "1 star"],
] as const;

function Stars({ rating }: { rating: number }) {
  return (
    <div className='flex gap-0.5' aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map(s => (
        <svg key={s} viewBox='0 0 24 24' className={`w-3.5 h-3.5 ${s <= rating ? "fill-amber-400" : "fill-slate-800"}`} aria-hidden='true'>
          <path d='M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z' />
        </svg>
      ))}
    </div>
  );
}

export default function ReviewsPage() {
  const [type, setType] = useState<(typeof TYPE_OPTIONS)[number][0]>("all");
  const [status, setStatus] = useState<(typeof STATUS_OPTIONS)[number][0]>("all");
  const [rating, setRating] = useState<(typeof RATING_OPTIONS)[number][0]>("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ReviewList | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const debouncedSearch = useDebounced(search);

  const load = useCallback(async () => {
    setLoading(true);
    const response = await apiClient.get<ReviewList>(
      `/admin/reviews${toQuery({ type, status, rating, search: debouncedSearch, page, limit: 15 })}`
    );
    if (response.success && response.data) setData(response.data);
    else setNotice({ tone: "error", text: response.message ?? "Could not load reviews." });
    setLoading(false);
  }, [type, status, rating, debouncedSearch, page]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => setPage(1), [type, status, rating, debouncedSearch]);

  const act = async (review: AdminReview, action: Action) => {
    let reason: string | undefined;
    if (action === "delete") {
      const input = window.prompt("Why are you deleting this review? (at least 5 characters, kept in the audit log)");
      if (input === null) return;
      reason = input.trim();
      if (reason.length < 5) {
        setNotice({ tone: "error", text: "Enter a reason of at least 5 characters." });
        return;
      }
    }
    setBusyId(review.id);
    setNotice(null);
    const response = await apiClient.patch<{ status: ReviewStatus }>(`/admin/reviews/${review.id}`, { action, reason });
    setBusyId(null);
    if (!response.success) {
      setNotice({ tone: "error", text: response.message ?? "Could not update the review." });
      return;
    }
    const labels: Record<Action, string> = {
      flag: "Review flagged and hidden from the site.",
      unflag: "Review is visible again.",
      delete: "Review deleted.",
      restore: "Review restored.",
    };
    setNotice({ tone: "success", text: `${labels[action]} Ratings were recalculated.` });
    void load();
  };

  const summary = data?.summary;

  return (
    <div className='animate-[pageEnter_0.3s_ease-out]'>
      <SectionHeader title='Reviews & Ratings' sub='Moderate course and book reviews. Flagged and deleted reviews are hidden from the site.' />

      <div className='grid grid-cols-2 xl:grid-cols-4 gap-3.5 mb-6'>
        <StatTile label='Visible reviews' value={summary ? summary.visible.toLocaleString() : "…"} />
        <StatTile label='Average rating' value={summary ? `${summary.averageRating.toFixed(1)} ⭐` : "…"} tone='text-amber-400' />
        <StatTile label='Flagged (hidden)' value={summary ? summary.flagged.toLocaleString() : "…"} tone='text-red-400' />
        <StatTile label='Deleted' value={summary ? summary.deleted.toLocaleString() : "…"} tone='text-slate-400' />
      </div>

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      <div className='mb-4 flex flex-wrap items-end gap-3'>
        <label className='flex min-w-[220px] flex-1 flex-col gap-1'>
          <span className='font-mono text-[10px] uppercase tracking-widest text-slate-500'>Search</span>
          <span className='relative'>
            <Search size={14} className='pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500' />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder='Review text, course/book title or email'
              className={`${inputClass} w-full pl-8`}
            />
          </span>
        </label>
        <FilterSelect label='Type' value={type} options={TYPE_OPTIONS} onChange={setType} />
        <FilterSelect label='Status' value={status} options={STATUS_OPTIONS} onChange={setStatus} />
        <FilterSelect label='Rating' value={rating} options={RATING_OPTIONS} onChange={setRating} />
      </div>

      <div className={cardClass}>
        <div className='relative'>
          {loading && !data && <EmptyRow>Loading reviews…</EmptyRow>}
          {data && data.items.length === 0 && <EmptyRow>No reviews match these filters.</EmptyRow>}
          {data?.items.map((r, i) => (
            <div
              key={r.id}
              className={`p-5 md:px-6 ${i < data.items.length - 1 ? "border-b border-slate-800" : ""} ${
                r.status === "FLAGGED" ? "bg-red-500/5" : r.status === "DELETED" ? "opacity-60" : ""
              }`}
            >
              <div className='mb-3 flex flex-wrap items-start justify-between gap-3'>
                <div className='flex min-w-0 items-center gap-3'>
                  <Avatar name={r.author.name} size={32} />
                  <div className='min-w-0'>
                    <div className='truncate text-sm font-semibold text-text'>{r.author.name}</div>
                    <div className='truncate text-xs text-soft'>
                      {r.target ? `${r.target.type === "COURSE" ? "Course" : "Book"}: ${r.target.title}` : "Unknown item"} ·{" "}
                      {formatDateTime(r.createdAt)}
                    </div>
                  </div>
                </div>
                <div className='flex items-center gap-2'>
                  {r.status === "FLAGGED" && <Badge variant='red'>🚩 Flagged</Badge>}
                  {r.status === "DELETED" && <Badge variant='gray'>Deleted</Badge>}
                  <Stars rating={r.rating} />
                </div>
              </div>
              {r.title && <p className='mb-1 text-sm font-semibold text-slate-200'>{r.title}</p>}
              <p className='mb-3.5 whitespace-pre-line text-sm leading-relaxed text-soft'>{r.body ?? <em>No written review.</em>}</p>
              <div className='flex flex-wrap gap-2'>
                {r.status === "VISIBLE" && (
                  <button type='button' className={buttonClass.ghost} disabled={busyId === r.id} onClick={() => void act(r, "flag")}>
                    <Flag size={12} /> Flag and hide
                  </button>
                )}
                {r.status === "FLAGGED" && (
                  <button type='button' className={buttonClass.success} disabled={busyId === r.id} onClick={() => void act(r, "unflag")}>
                    <Undo2 size={12} /> Unflag
                  </button>
                )}
                {r.status !== "DELETED" ? (
                  <button type='button' className={buttonClass.danger} disabled={busyId === r.id} onClick={() => void act(r, "delete")}>
                    <Trash2 size={12} /> Delete
                  </button>
                ) : (
                  <button type='button' className={buttonClass.success} disabled={busyId === r.id} onClick={() => void act(r, "restore")}>
                    <RotateCcw size={12} /> Restore
                  </button>
                )}
              </div>
            </div>
          ))}
          <Pager pagination={data?.pagination ?? null} onPage={setPage} />
        </div>
      </div>
    </div>
  );
}
