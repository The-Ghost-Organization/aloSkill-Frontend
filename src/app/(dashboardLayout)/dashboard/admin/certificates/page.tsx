"use client";

import { ExternalLink, RotateCcw, Search, ShieldX } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { apiClient } from "@/lib/api/client";
import type { Certificate } from "@/lib/learning/types";
import {
  buttonClass,
  cardClass,
  EmptyRow,
  formatDateTime,
  inputClass,
  Notice,
  Pager,
  type Pagination,
  toQuery,
  useDebounced,
} from "../AdminUi";
import { SectionHeader } from "../Components";

export default function AdminCertificatesPage() {
  const [search, setSearch] = useState("");
  const q = useDebounced(search);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Certificate[] | null>(null);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<Certificate | null>(null);
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    const r = await apiClient.get<{ items: Certificate[]; pagination: Pagination }>(
      `/learning/admin/certificates${toQuery({ search: q, page, limit: 20 })}`,
    );
    if (r.success && r.data) {
      setRows(r.data.items);
      setPagination(r.data.pagination);
      setError(null);
    } else setError(r.message ?? "Could not load certificates.");
  }, [q, page]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => setPage(1), [q]);

  const act = async (c: Certificate, action: "revoke" | "restore", why?: string) => {
    const r = await apiClient.patch(`/learning/admin/certificates/${c.id}`, { action, ...(why ? { reason: why } : {}) });
    if (!r.success) {
      setError(r.message ?? "Could not update the certificate.");
      return;
    }
    setNotice(action === "revoke" ? `Certificate ${c.code} revoked.` : `Certificate ${c.code} restored.`);
    setRevoking(null);
    setReason("");
    void load();
  };

  return (
    <div className='animate-[pageEnter_0.3s_ease-out]'>
      <SectionHeader title='Certificates' sub='Issued when a student finishes every lesson of a course.' />
      {notice && <Notice tone='success'>{notice}</Notice>}
      {error && <Notice tone='error'>{error}</Notice>}
      <div className={`${cardClass} mb-4 p-4`}>
        <span className='relative block max-w-md'>
          <Search size={14} className='absolute left-3 top-1/2 -translate-y-1/2 text-slate-500' />
          <input
            className={`${inputClass} w-full pl-8`}
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder='Code, student or course'
            aria-label='Search certificates'
          />
        </span>
      </div>
      <div className={`${cardClass} overflow-x-auto`}>
        {!rows && !error && <EmptyRow>Loading certificates…</EmptyRow>}
        {rows?.length === 0 && <EmptyRow>No certificates found.</EmptyRow>}
        {rows && rows.length > 0 && (
          <table className='w-full min-w-[760px] text-left text-sm'>
            <thead className='border-b border-slate-800 font-mono text-[10px] uppercase tracking-widest text-slate-500'>
              <tr>
                <th className='px-5 py-3 font-medium'>Student</th>
                <th className='px-3 py-3 font-medium'>Course</th>
                <th className='px-3 py-3 font-medium'>Code</th>
                <th className='px-3 py-3 font-medium'>Issued</th>
                <th className='px-5 py-3' />
              </tr>
            </thead>
            <tbody>
              {rows.map(c => (
                <tr key={c.id} className='border-b border-slate-800/70 last:border-0'>
                  <td className='px-5 py-3 text-slate-100'>{c.studentName}</td>
                  <td className='px-3 py-3 text-slate-300'>{c.courseTitle}</td>
                  <td className='px-3 py-3 font-mono text-xs text-slate-300'>
                    {c.code}
                    {c.revoked && <span className='ml-2 rounded-full bg-red-500/10 px-2 py-0.5 text-red-400'>Revoked</span>}
                  </td>
                  <td className='px-3 py-3 text-xs text-slate-400'>{formatDateTime(c.issuedAt)}</td>
                  <td className='px-5 py-3'>
                    <div className='flex justify-end gap-2'>
                      <Link href={c.url} target='_blank' className={buttonClass.ghost}>
                        <ExternalLink size={13} /> View
                      </Link>
                      {c.revoked ? (
                        <button type='button' onClick={() => void act(c, "restore")} className={buttonClass.success}>
                          <RotateCcw size={13} /> Restore
                        </button>
                      ) : (
                        <button type='button' onClick={() => setRevoking(c)} className={buttonClass.danger}>
                          <ShieldX size={13} /> Revoke
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pager pagination={pagination} onPage={setPage} />
      </div>

      {revoking && (
        <div className='fixed inset-0 z-100 flex items-center justify-center bg-black/60 p-4' onClick={() => setRevoking(null)}>
          <div
            role='dialog'
            aria-modal='true'
            aria-labelledby='revoke-title'
            className='w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6'
            onClick={e => e.stopPropagation()}
          >
            <h2 id='revoke-title' className='text-lg font-bold text-slate-100'>
              Revoke certificate {revoking.code}?
            </h2>
            <p className='mt-1 text-sm text-slate-400'>
              Anyone checking this code will see that it was revoked, with your reason.
            </p>
            <textarea
              className={`${inputClass} mt-4 min-h-24 w-full`}
              value={reason}
              maxLength={500}
              onChange={e => setReason(e.target.value)}
              placeholder='Reason'
            />
            <div className='mt-4 flex justify-end gap-2'>
              <button type='button' onClick={() => setRevoking(null)} className={buttonClass.ghost}>
                Cancel
              </button>
              <button
                type='button'
                disabled={reason.trim().length < 3}
                onClick={() => void act(revoking, "revoke", reason.trim())}
                className={buttonClass.danger}
              >
                Revoke
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
