"use client";

import { CheckCircle2, MessageSquare } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import QuestionThreadView from "@/components/learning/QuestionThreadView";
import { apiClient } from "@/lib/api/client";
import { type QuestionSummary, timeAgo } from "@/lib/learning/types";

type Status = "unanswered" | "answered" | "all";
type ListResponse = {
  items: QuestionSummary[];
  unanswered: number;
  pagination: { page: number; total: number; hasMore: boolean };
};

export default function InstructorQuestionsPage() {
  const [status, setStatus] = useState<Status>("unanswered");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await apiClient.get<ListResponse>(`/learning/instructor/questions?status=${status}&page=${page}&limit=20`);
    if (r.success && r.data) {
      setData(r.data);
      setError(null);
    } else setError(r.message ?? "Could not load questions.");
  }, [status, page]);
  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className='flex w-full flex-col gap-4 pb-8'>
      <div>
        <h1 className='text-xl font-bold text-gray-900'>Student questions</h1>
        <p className='mt-1 text-sm text-gray-500'>
          Questions students ask on your lessons. Your reply marks a question as answered.
        </p>
      </div>
      <div className='rounded-xl bg-white p-4 sm:p-5'>
        {openId ? (
          <QuestionThreadView questionId={openId} onBack={() => setOpenId(null)} onChanged={() => void load()} />
        ) : (
          <>
            <div className='mb-4 flex flex-wrap gap-2'>
              {(
                [
                  ["unanswered", `Not answered${data ? ` (${data.unanswered})` : ""}`],
                  ["answered", "Answered"],
                  ["all", "All"],
                ] as const
              ).map(([value, text]) => (
                <button
                  key={value}
                  type='button'
                  onClick={() => {
                    setStatus(value);
                    setPage(1);
                  }}
                  className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
                    status === value ? "bg-orange-500 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  {text}
                </button>
              ))}
            </div>
            {error && <p className='mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700'>{error}</p>}
            {!data && !error && <p className='text-sm text-gray-500'>Loading…</p>}
            {data?.items.length === 0 && (
              <div className='flex flex-col items-center gap-2 py-10 text-center text-sm text-gray-500'>
                <MessageSquare className='h-8 w-8 text-gray-300' />
                {status === "unanswered" ? "You're all caught up." : "No questions here."}
              </div>
            )}
            <div className='space-y-3'>
              {data?.items.map(q => (
                <button
                  key={q.id}
                  type='button'
                  onClick={() => setOpenId(q.id)}
                  className='w-full rounded-lg border border-gray-200 p-4 text-left hover:border-orange-300'
                >
                  <div className='flex items-start justify-between gap-3'>
                    <h2 className='font-semibold text-gray-900'>{q.title}</h2>
                    {q.answered && (
                      <span className='inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700'>
                        <CheckCircle2 size={12} /> Answered
                      </span>
                    )}
                  </div>
                  <p className='text-xs text-gray-500'>
                    {q.course?.title} · {q.lesson?.title}
                  </p>
                  {q.body && <p className='mt-1 line-clamp-2 text-sm text-gray-700'>{q.body}</p>}
                  <p className='mt-2 text-xs text-gray-500'>
                    {q.author.name} · {timeAgo(q.createdAt)} · {q.replies} {q.replies === 1 ? "reply" : "replies"}
                  </p>
                </button>
              ))}
            </div>
            {data && data.pagination.total > 20 && (
              <div className='mt-4 flex justify-between text-sm'>
                <button type='button' disabled={page <= 1} onClick={() => setPage(p => p - 1)} className='rounded-lg border px-3 py-1.5 disabled:opacity-40'>
                  Previous
                </button>
                <button type='button' disabled={!data.pagination.hasMore} onClick={() => setPage(p => p + 1)} className='rounded-lg border px-3 py-1.5 disabled:opacity-40'>
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
