"use client";

import { Award, Printer, ShieldCheck, ShieldX } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useSiteSettings } from "@/lib/site-settings/SiteSettingsContext";
import { apiClient } from "@/lib/api/client";
import type { Certificate } from "@/lib/learning/types";

/** Printable certificate that doubles as the public verification page. */
export default function CertificatePage() {
  const { code } = useParams<{ code: string }>();
  const site = useSiteSettings();
  const [cert, setCert] = useState<Certificate | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void apiClient.get<Certificate>(`/learning/certificates/verify/${encodeURIComponent(code)}`).then(r => {
      if (r.success && r.data) setCert(r.data);
      else setError(r.message ?? "Certificate not found.");
    });
  }, [code]);

  if (error) {
    return (
      <main className='mx-auto max-w-xl px-4 py-16 text-center'>
        <ShieldX className='mx-auto h-10 w-10 text-red-500' />
        <h1 className='mt-3 text-xl font-bold text-gray-900'>We could not find this certificate</h1>
        <p className='mt-1 text-gray-600'>Check the code and try again.</p>
      </main>
    );
  }
  if (!cert) return <p className='py-16 text-center text-gray-500'>Checking certificate…</p>;

  const issued = new Date(cert.issuedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  return (
    <main className='mx-auto w-full max-w-4xl px-4 py-8'>
      <div
        className={`mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg px-4 py-3 text-sm print:hidden ${
          cert.revoked ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-800"
        }`}
      >
        <span className='inline-flex items-center gap-2 font-semibold'>
          {cert.revoked ? <ShieldX size={16} /> : <ShieldCheck size={16} />}
          {cert.revoked
            ? `This certificate was revoked${cert.revokedReason ? `: ${cert.revokedReason}` : "."}`
            : "This certificate is genuine and was issued by Aloskill."}
        </span>
        {!cert.revoked && (
          <button
            type='button'
            onClick={() => window.print()}
            className='inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 font-semibold text-gray-800 shadow-sm'
          >
            <Printer size={14} /> Print or save as PDF
          </button>
        )}
      </div>

      <section
        className={`relative aspect-[1.414] w-full overflow-hidden rounded-xl border-8 border-double border-orange-300 bg-white p-6 text-center shadow-lg sm:p-12 ${
          cert.revoked ? "opacity-50" : ""
        }`}
      >
        <div className='flex h-full flex-col items-center justify-center'>
          <Award className='h-10 w-10 text-orange-500 sm:h-14 sm:w-14' />
          <p className='mt-2 text-xs font-semibold uppercase tracking-[0.3em] text-orange-600 sm:text-sm'>
            Certificate of completion
          </p>
          <p className='mt-4 text-sm text-gray-500 sm:mt-6'>This certifies that</p>
          <h1 className='mt-1 font-serif text-2xl font-bold text-gray-900 sm:text-4xl'>{cert.studentName}</h1>
          <p className='mt-3 text-sm text-gray-500 sm:mt-4'>has completed the course</p>
          <h2 className='mt-1 max-w-2xl text-lg font-semibold text-gray-900 sm:text-2xl'>{cert.courseTitle}</h2>
          {cert.instructorName && <p className='mt-2 text-sm text-gray-600'>taught by {cert.instructorName}</p>}
          <div className='mt-6 flex w-full max-w-2xl flex-wrap items-end justify-between gap-4 text-left text-xs text-gray-500 sm:mt-10 sm:text-sm'>
            <div>
              <p className='font-semibold text-gray-800'>{issued}</p>
              <p>Date issued</p>
            </div>
            <div className='text-center'>
              <p className='font-bold text-gray-900'>{site.platformName || "Aloskill"}</p>
            </div>
            <div className='text-right'>
              <p className='font-mono font-semibold text-gray-800'>{cert.code}</p>
              <p>Verify at /certificates/{cert.code}</p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
