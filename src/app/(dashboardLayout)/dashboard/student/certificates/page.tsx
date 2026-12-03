"use client";

/* eslint-disable @next/next/no-img-element */
import { Award } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { apiClient } from "@/lib/api/client";
import type { Certificate } from "@/lib/learning/types";

export default function StudentCertificatesPage() {
  const [certs, setCerts] = useState<Certificate[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void apiClient.get<Certificate[]>("/learning/certificates").then(r => {
      if (r.success && r.data) setCerts(r.data);
      else setError(r.message ?? "Could not load your certificates.");
    });
  }, []);

  return (
    <div className='w-full space-y-4'>
      <div>
        <h1 className='text-xl font-bold text-gray-900'>Certificates</h1>
        <p className='text-sm text-gray-500'>Finish every lesson in a course, then get your certificate from the course player.</p>
      </div>
      {error && <p className='rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700'>{error}</p>}
      {!certs && !error && <p className='text-sm text-gray-500'>Loading…</p>}
      {certs?.length === 0 && (
        <div className='rounded-xl bg-white p-8 text-center text-sm text-gray-500'>
          <Award className='mx-auto mb-2 h-8 w-8 text-gray-300' />
          No certificates yet.
        </div>
      )}
      <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3'>
        {certs?.map(c => (
          <div key={c.id} className='overflow-hidden rounded-xl border border-gray-100 bg-white'>
            {c.thumbnailUrl ? (
              <img src={c.thumbnailUrl} alt='' className='aspect-video w-full object-cover' />
            ) : (
              <div className='flex aspect-video items-center justify-center bg-orange-50'>
                <Award className='h-10 w-10 text-orange-400' />
              </div>
            )}
            <div className='space-y-1 p-4'>
              <h2 className='font-semibold text-gray-900'>{c.courseTitle}</h2>
              <p className='text-xs text-gray-500'>
                Issued {new Date(c.issuedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} ·{" "}
                <span className='font-mono'>{c.code}</span>
              </p>
              {c.revoked ? (
                <p className='text-sm text-red-600'>Revoked{c.revokedReason ? `: ${c.revokedReason}` : ""}</p>
              ) : (
                <Link href={c.url} target='_blank' className='inline-block pt-2 text-sm font-semibold text-orange-600 hover:underline'>
                  View and print
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
