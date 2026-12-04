"use client";

import { Award } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { apiClient } from "@/lib/api/client";
import type { Certificate, CourseProgress } from "@/lib/learning/types";

/**
 * Course progress for enrolled students, with the certificate button once
 * every lesson is done. `completedLessons` re-checks after each lesson.
 */
export default function CourseCertificateBar({ courseId, completedLessons }: { courseId: string; completedLessons: number }) {
  const [progress, setProgress] = useState<CourseProgress | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stale = false;
    void apiClient.get<CourseProgress>(`/learning/courses/${courseId}/progress`).then(r => {
      if (!stale && r.success && r.data) setProgress(r.data);
    });
    return () => {
      stale = true;
    };
  }, [courseId, completedLessons]);

  if (!progress || progress.total === 0) return null;

  const claim = async () => {
    setClaiming(true);
    const r = await apiClient.post<Certificate>(`/learning/courses/${courseId}/certificate`, {});
    setClaiming(false);
    if (r.success && r.data) setProgress({ ...progress, certificate: r.data });
    else setError(r.message ?? "Could not get your certificate.");
  };

  return (
    <div className='mt-4 rounded-lg border border-gray-200 bg-white p-4'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div className='min-w-[200px] flex-1'>
          <p className='text-sm font-semibold text-navy'>
            Course progress: {progress.done} of {progress.total} lessons ({Math.round(progress.percent)}%)
          </p>
          <div className='mt-2 h-2 w-full rounded bg-gray-200'>
            <div className='h-full rounded bg-orange-500 transition-all' style={{ width: `${progress.percent}%` }} />
          </div>
        </div>
        {progress.certificate && !progress.certificate.revoked ? (
          <Link
            href={progress.certificate.url}
            target='_blank'
            className='inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700'
          >
            <Award size={16} /> View certificate
          </Link>
        ) : progress.complete ? (
          <button
            type='button'
            disabled={claiming}
            onClick={() => void claim()}
            className='inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-50'
          >
            <Award size={16} /> {claiming ? "Preparing…" : "Get your certificate"}
          </button>
        ) : null}
      </div>
      {error && <p className='mt-2 text-sm text-red-600'>{error}</p>}
    </div>
  );
}
