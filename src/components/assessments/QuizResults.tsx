"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { apiClient } from "@/lib/api/client";
import type { QuizResultsResponse } from "./types";

/** Instructor view of quiz performance for one course: one row per student per quiz. */
export default function QuizResults({
  courseId,
  revision,
}: {
  courseId: string;
  revision: number;
}) {
  const [data, setData] = useState<QuizResultsResponse | null>(null),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(""),
    [quizId, setQuizId] = useState(""),
    [retry, setRetry] = useState(0);
  const generation = useRef(0);
  useEffect(() => {
    const request = ++generation.current;
    setLoading(true);
    setError("");
    void apiClient
      .get<QuizResultsResponse>(`/assessments/courses/${encodeURIComponent(courseId)}/quiz-results`)
      .then(response => {
        if (request !== generation.current) return;
        setLoading(false);
        const loaded = response.success ? response.data : undefined;
        if (loaded) {
          setData(loaded);
          setQuizId(current =>
            loaded.quizzes.some(q => q.id === current) ? current : (loaded.quizzes[0]?.id ?? "")
          );
        } else {
          setData(null);
          setError(response.message ?? "Quiz results could not load.");
        }
      });
    return () => {
      generation.current++;
    };
  }, [courseId, revision, retry]);
  const quiz = data?.quizzes.find(q => q.id === quizId);
  const rows = useMemo(
    () =>
      (data?.students ?? [])
        .filter(row => row.quizId === quizId)
        .sort((a, b) => (b.lastSubmittedAt ?? "").localeCompare(a.lastSubmittedAt ?? "")),
    [data, quizId]
  );
  const submitted = rows.filter(row => row.bestScore !== null);
  const passed = rows.filter(row => row.passed).length;
  const average = submitted.length
    ? Math.round(
        (submitted.reduce((sum, row) => sum + (row.bestScore ?? 0), 0) / submitted.length) * 10
      ) / 10
    : null;

  if (loading)
    return (
      <div className='flex items-center gap-3 rounded-xl border bg-white p-8 text-gray-600'>
        <Loader2 className='h-5 w-5 animate-spin' />
        Loading quiz results…
      </div>
    );
  if (error)
    return (
      <div
        role='alert'
        className='rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800'
      >
        {error}
        <button
          className='ml-3 underline'
          onClick={() => setRetry(r => r + 1)}
        >
          Retry
        </button>
      </div>
    );
  if (!data || data.quizzes.length === 0)
    return (
      <div className='rounded-xl border bg-white p-8 text-center text-sm text-gray-600'>
        This course has no quizzes yet.
      </div>
    );
  return (
    <section
      className='space-y-4'
      aria-label='Quiz results'
    >
      <label className='block text-sm font-medium'>
        Quiz
        <select
          className='mt-2 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600'
          value={quizId}
          onChange={e => setQuizId(e.target.value)}
        >
          {data.quizzes.map(q => (
            <option
              key={q.id}
              value={q.id}
            >
              {q.lessonTitle ? `${q.lessonTitle} · ` : ""}
              {q.title}
              {q.isActive ? "" : " (removed)"}
            </option>
          ))}
        </select>
      </label>
      {quiz && (
        <dl className='grid grid-cols-2 gap-3 sm:grid-cols-4'>
          {[
            ["Students", String(rows.length)],
            ["Passed", `${passed}`],
            ["Average best score", average === null ? "–" : `${average}%`],
            ["Pass mark", `${quiz.passingScore}% · ${quiz.attemptsAllowed} attempts`],
          ].map(([label, value]) => (
            <div
              key={label}
              className='rounded-xl border bg-white p-4'
            >
              <dt className='text-xs text-gray-500'>{label}</dt>
              <dd className='mt-1 text-lg font-semibold tabular-nums text-gray-900'>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {data.truncated && (
        <p className='text-xs text-amber-700'>
          Showing the most recent 5,000 attempts for this course.
        </p>
      )}
      {rows.length === 0 ? (
        <div className='rounded-xl border bg-white p-8 text-center text-sm text-gray-600'>
          No student has started this quiz yet.
        </div>
      ) : (
        <div className='overflow-x-auto rounded-xl border bg-white'>
          <table className='w-full min-w-[640px] text-left text-sm'>
            <thead className='border-b bg-gray-50 text-xs uppercase tracking-wide text-gray-500'>
              <tr>
                <th
                  scope='col'
                  className='px-4 py-3'
                >
                  Student
                </th>
                <th
                  scope='col'
                  className='px-4 py-3'
                >
                  Best score
                </th>
                <th
                  scope='col'
                  className='px-4 py-3'
                >
                  Status
                </th>
                <th
                  scope='col'
                  className='px-4 py-3'
                >
                  Attempts
                </th>
                <th
                  scope='col'
                  className='px-4 py-3'
                >
                  Last submitted
                </th>
              </tr>
            </thead>
            <tbody className='divide-y'>
              {rows.map(row => (
                <tr key={`${row.quizId}-${row.userId}`}>
                  <td className='px-4 py-3'>
                    <div className='font-medium text-gray-900'>
                      {row.student.displayName || row.student.email}
                    </div>
                    {row.student.displayName && (
                      <div className='text-xs text-gray-500'>{row.student.email}</div>
                    )}
                  </td>
                  <td className='px-4 py-3 tabular-nums'>
                    {row.bestScore === null ? "–" : `${row.bestScore}%`}
                    {row.attempts.length > 1 && (
                      <div className='text-xs text-gray-500'>
                        All: {row.attempts.map(a => `${a.scoreAchieved}%`).join(", ")}
                      </div>
                    )}
                  </td>
                  <td className='px-4 py-3'>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${row.passed ? "bg-emerald-50 text-emerald-800" : row.inProgress && row.bestScore === null ? "bg-gray-100 text-gray-700" : "bg-amber-50 text-amber-800"}`}
                    >
                      {row.passed
                        ? "Passed"
                        : row.inProgress && row.bestScore === null
                          ? "In progress"
                          : "Not passed"}
                    </span>
                    {row.inProgress && row.bestScore !== null && (
                      <div className='mt-1 text-xs text-gray-500'>Retake in progress</div>
                    )}
                  </td>
                  <td className='px-4 py-3 tabular-nums'>
                    {row.attemptsUsed} / {quiz?.attemptsAllowed ?? "–"}
                  </td>
                  <td className='px-4 py-3 text-gray-600'>
                    {row.lastSubmittedAt ? new Date(row.lastSubmittedAt).toLocaleString() : "–"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
