"use client";

import { ArrowLeft, CheckCircle2, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiClient } from "@/lib/api/client";
import { type QuestionThread, type Reply, timeAgo } from "@/lib/learning/types";

/** One question with its replies and a reply box. Used by students and instructors. */
export default function QuestionThreadView({
  questionId,
  onBack,
  onChanged,
}: {
  questionId: string;
  onBack: () => void;
  onChanged?: () => void;
}) {
  const [thread, setThread] = useState<QuestionThread | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    const r = await apiClient.get<QuestionThread>(`/learning/questions/${questionId}`);
    if (r.success && r.data) setThread(r.data);
    else setError(r.message ?? "Could not load this question.");
  }, [questionId]);
  useEffect(() => {
    void load();
  }, [load]);

  const send = async () => {
    if (!draft.trim()) return;
    setSending(true);
    const r = await apiClient.post<Reply>(`/learning/questions/${questionId}/replies`, { body: draft.trim() });
    setSending(false);
    if (r.success) {
      setDraft("");
      void load();
      onChanged?.();
    } else setError(r.message ?? "Could not post your reply.");
  };

  const remove = async (commentId: string, isQuestion: boolean) => {
    if (!window.confirm(isQuestion ? "Delete this question and its replies?" : "Delete this reply?")) return;
    const r = await apiClient.delete(`/learning/comments/${commentId}`);
    if (!r.success) {
      setError(r.message ?? "Could not delete.");
      return;
    }
    onChanged?.();
    if (isQuestion) onBack();
    else void load();
  };

  return (
    <div className='space-y-4'>
      <button type='button' onClick={onBack} className='inline-flex items-center gap-1 text-sm text-muted hover:text-orange-dark'>
        <ArrowLeft size={14} /> All questions
      </button>
      {error && <p className='rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700'>{error}</p>}
      {!thread && !error && <p className='text-sm text-muted'>Loading…</p>}
      {thread && (
        <>
          <div className='rounded-lg border border-gray-200 p-4'>
            <div className='flex items-start justify-between gap-3'>
              <div>
                <h3 className='font-semibold text-navy'>{thread.title}</h3>
                <p className='text-xs text-muted'>
                  {thread.author.name} · {timeAgo(thread.createdAt)} · {thread.lesson.title}
                </p>
              </div>
              {thread.answered && (
                <span className='inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700'>
                  <CheckCircle2 size={12} /> Answered
                </span>
              )}
            </div>
            <p className='mt-3 whitespace-pre-wrap text-gray-800'>{thread.body ?? "This question was deleted."}</p>
          </div>

          <div className='space-y-3'>
            {thread.replies.map(reply => (
              <div
                key={reply.id}
                className={`rounded-lg border p-3 ${reply.isInstructor ? "border-orange-200 bg-orange-50/50" : "border-gray-200"}`}
              >
                <div className='flex items-start justify-between gap-2'>
                  <p className='text-sm font-semibold text-navy'>
                    {reply.author.name}
                    {reply.isInstructor && (
                      <span className='ml-2 rounded bg-orange-500 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white'>
                        Instructor
                      </span>
                    )}
                    <span className='ml-2 text-xs font-normal text-muted'>
                      {timeAgo(reply.createdAt)}
                      {reply.edited ? " · edited" : ""}
                    </span>
                  </p>
                  {!reply.deleted && (reply.isMine || thread.canModerate) && (
                    <button
                      type='button'
                      aria-label='Delete reply'
                      onClick={() => void remove(reply.id, false)}
                      className='rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-600'
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
                <p className={`mt-1 whitespace-pre-wrap text-sm ${reply.deleted ? "italic text-muted" : "text-gray-800"}`}>
                  {reply.deleted ? "This reply was deleted." : reply.body}
                </p>
              </div>
            ))}
            {thread.replies.length === 0 && <p className='text-sm text-muted'>No replies yet.</p>}
          </div>

          <div>
            <textarea
              placeholder='Write a reply…'
              rows={3}
              maxLength={5000}
              value={draft}
              onChange={e => setDraft(e.target.value)}
              className='w-full resize-none rounded-lg border border-gray-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-orange-500'
            />
            <div className='mt-2 flex flex-wrap gap-2'>
              <button
                type='button'
                disabled={!draft.trim() || sending}
                onClick={() => void send()}
                className='rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-50'
              >
                {sending ? "Posting…" : "Post reply"}
              </button>
              {(thread.isMine || thread.canModerate) && thread.rootCommentId && (
                <button
                  type='button'
                  onClick={() => void remove(thread.rootCommentId as string, true)}
                  className='rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50'
                >
                  Delete question
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
