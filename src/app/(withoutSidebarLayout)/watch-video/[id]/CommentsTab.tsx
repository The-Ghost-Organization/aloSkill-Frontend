"use client";

import { CheckCircle2, MessageSquare } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import QuestionThreadView from "@/components/learning/QuestionThreadView";
import { apiClient } from "@/lib/api/client";
import { type QuestionSummary, timeAgo } from "@/lib/learning/types";
import type { PrivateLesson } from "../../courses/allCourses.types";

type Filter = "all" | "mine" | "unanswered";
type ListResponse = { items: QuestionSummary[]; pagination: { total: number; hasMore: boolean; page: number } };

/** Lesson Q&A: questions from learners, answered by the instructor and classmates. */
export default function CommentsTab({ content }: { content: PrivateLesson | null }) {
  const lessonId = content?.id;
  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [posting, setPosting] = useState(false);

  const load = useCallback(async () => {
    if (!lessonId) return;
    const query = new URLSearchParams({ page: String(page), limit: "10" });
    if (filter === "mine") query.set("mine", "true");
    if (filter === "unanswered") query.set("status", "unanswered");
    const r = await apiClient.get<ListResponse>(`/learning/lessons/${lessonId}/questions?${query.toString()}`);
    if (r.success && r.data) {
      const next = r.data;
      setData(prev => (page === 1 || !prev ? next : { ...next, items: [...prev.items, ...next.items] }));
      setError(null);
    } else setError(r.message ?? "Could not load questions.");
  }, [lessonId, filter, page]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    setOpenId(null);
    setPage(1);
    setData(null);
  }, [lessonId, filter]);

  const ask = async () => {
    if (!lessonId) return;
    setPosting(true);
    const r = await apiClient.post<QuestionSummary>(`/learning/lessons/${lessonId}/questions`, {
      title: title.trim(),
      body: body.trim(),
    });
    setPosting(false);
    if (r.success && r.data) {
      setTitle("");
      setBody("");
      setAsking(false);
      setPage(1);
      setData(null);
      void load();
    } else setError(r.message ?? "Could not post your question.");
  };

  if (openId) {
    return (
      <QuestionThreadView
        questionId={openId}
        onBack={() => {
          setOpenId(null);
          setPage(1);
          void load();
        }}
      />
    );
  }

  return (
    <div className='space-y-5'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <h3 className='text-lg font-semibold text-navy'>
          Questions about this lesson{data ? ` (${data.pagination.total})` : ""}
        </h3>
        <div className='flex gap-2'>
          <select
            value={filter}
            onChange={e => setFilter(e.target.value as Filter)}
            aria-label='Filter questions'
            className='rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500'
          >
            <option value='all'>All questions</option>
            <option value='unanswered'>Not answered yet</option>
            <option value='mine'>My questions</option>
          </select>
          <button
            type='button'
            onClick={() => setAsking(v => !v)}
            className='rounded-lg bg-orange-500 px-3 py-2 text-sm font-semibold text-white hover:bg-orange-600'
          >
            Ask a question
          </button>
        </div>
      </div>

      {error && <p className='rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700'>{error}</p>}

      {asking && (
        <div className='space-y-2 rounded-lg border border-gray-200 p-4'>
          <input
            placeholder='Short title, e.g. "Why does the layout break on mobile?"'
            maxLength={200}
            value={title}
            onChange={e => setTitle(e.target.value)}
            className='w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500'
          />
          <textarea
            placeholder='Describe your question. Mention the time in the video if it helps.'
            rows={4}
            maxLength={5000}
            value={body}
            onChange={e => setBody(e.target.value)}
            className='w-full resize-none rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500'
          />
          <div className='flex gap-2'>
            <button
              type='button'
              disabled={title.trim().length < 5 || !body.trim() || posting}
              onClick={() => void ask()}
              className='rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-50'
            >
              {posting ? "Posting…" : "Post question"}
            </button>
            <button type='button' onClick={() => setAsking(false)} className='rounded-lg border border-gray-300 px-4 py-2 text-sm'>
              Cancel
            </button>
          </div>
        </div>
      )}

      {!data && !error && <p className='text-sm text-muted'>Loading questions…</p>}
      {data?.items.length === 0 && (
        <div className='flex flex-col items-center gap-2 py-8 text-center text-muted'>
          <MessageSquare className='h-8 w-8 text-gray-300' />
          <p>No questions yet. Be the first to ask.</p>
        </div>
      )}
      <div className='space-y-3'>
        {data?.items.map(q => (
          <button
            key={q.id}
            type='button'
            onClick={() => setOpenId(q.id)}
            className='w-full rounded-lg border border-gray-200 p-4 text-left transition-colors hover:border-orange-300'
          >
            <div className='flex items-start justify-between gap-3'>
              <h4 className='font-semibold text-navy'>{q.title}</h4>
              {q.answered && (
                <span className='inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700'>
                  <CheckCircle2 size={12} /> Answered
                </span>
              )}
            </div>
            {q.body && <p className='mt-1 line-clamp-2 text-sm text-gray-700'>{q.body}</p>}
            <p className='mt-2 text-xs text-muted'>
              {q.author.name} · {timeAgo(q.createdAt)} · {q.replies} {q.replies === 1 ? "reply" : "replies"}
            </p>
          </button>
        ))}
      </div>
      {data?.pagination.hasMore && (
        <button
          type='button'
          onClick={() => setPage(p => p + 1)}
          className='w-full rounded-lg border border-gray-300 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50'
        >
          Show more questions
        </button>
      )}
    </div>
  );
}
