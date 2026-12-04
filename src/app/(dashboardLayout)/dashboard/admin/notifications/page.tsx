"use client";

import { Send } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiClient } from "@/lib/api/client";
import { buttonClass, cardClass, EmptyRow, formatDateTime, inputClass, Notice } from "../AdminUi";
import { SectionHeader } from "../Components";

type Audience = "ALL" | "STUDENTS" | "INSTRUCTORS";
type Broadcast = {
  id: string;
  title: string;
  message: string;
  actionUrl: string | null;
  audience: Audience;
  recipientCount: number;
  readCount: number;
  createdAt: string;
};
const AUDIENCE_TEXT: Record<Audience, string> = { ALL: "Everyone", STUDENTS: "Students", INSTRUCTORS: "Instructors" };

export default function NotificationsPage() {
  const [history, setHistory] = useState<Broadcast[] | null>(null);
  const [sizes, setSizes] = useState<Record<Audience, number> | null>(null);
  const [audience, setAudience] = useState<Audience>("ALL");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [actionUrl, setActionUrl] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [h, s] = await Promise.all([
      apiClient.get<Broadcast[]>("/platform/admin/broadcasts"),
      apiClient.get<Record<Audience, number>>("/platform/admin/broadcasts/audiences"),
    ]);
    if (h.success && h.data) setHistory(h.data);
    else setError(h.message ?? "Could not load past broadcasts.");
    if (s.success && s.data) setSizes(s.data);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const send = async () => {
    const count = sizes?.[audience];
    if (!window.confirm(`Send "${title.trim()}" to ${count ?? "all"} ${AUDIENCE_TEXT[audience].toLowerCase()}? This cannot be undone.`)) return;
    setSending(true);
    setError(null);
    const r = await apiClient.post<Broadcast>("/platform/admin/broadcasts", {
      title: title.trim(),
      message: message.trim(),
      audience,
      actionUrl: actionUrl.trim() || null,
    });
    setSending(false);
    if (!r.success || !r.data) {
      setError(r.message ?? "Could not send the broadcast.");
      return;
    }
    setNotice(`Sent to ${r.data.recipientCount.toLocaleString()} people.`);
    setTitle("");
    setMessage("");
    setActionUrl("");
    void load();
  };

  const linkOk = !actionUrl.trim() || /^\/(?!\/)[\w\-./?=&%#]*$/.test(actionUrl.trim());

  return (
    <div className='animate-[pageEnter_0.3s_ease-out]'>
      <SectionHeader title='Notification Center' sub='Send an announcement to users’ notification bell.' />
      {notice && <Notice tone='success'>{notice}</Notice>}
      {error && <Notice tone='error'>{error}</Notice>}

      <div className='grid grid-cols-1 gap-5 lg:grid-cols-2'>
        <div className={`${cardClass} p-6`}>
          <h2 className='mb-1 text-[15px] font-bold text-slate-100'>Compose</h2>
          <p className='mb-5 text-xs text-slate-500'>
            Announcements appear in the notification bell right away. Email and mobile push are not connected yet.
          </p>
          <div className='mb-4'>
            <span className='mb-2 block font-mono text-[10px] uppercase tracking-widest text-slate-500'>Send to</span>
            <div className='flex gap-2' role='radiogroup' aria-label='Audience'>
              {(Object.keys(AUDIENCE_TEXT) as Audience[]).map(a => (
                <button
                  key={a}
                  type='button'
                  role='radio'
                  aria-checked={audience === a}
                  onClick={() => setAudience(a)}
                  className={`flex-1 rounded-lg px-3 py-2.5 text-sm font-semibold transition-all ${
                    audience === a
                      ? "bg-linear-to-br from-orange-500 to-orange-700 text-white shadow-lg shadow-orange-500/20"
                      : "border border-slate-800 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                  }`}
                >
                  {AUDIENCE_TEXT[a]}
                  <span className='block text-[11px] font-normal opacity-80'>{sizes ? `${sizes[a].toLocaleString()} people` : "…"}</span>
                </button>
              ))}
            </div>
          </div>
          <label className='mb-3 block'>
            <span className='mb-2 block font-mono text-[10px] uppercase tracking-widest text-slate-500'>Title</span>
            <input className={`${inputClass} w-full`} value={title} maxLength={150} onChange={e => setTitle(e.target.value)} />
          </label>
          <label className='mb-3 block'>
            <span className='mb-2 block font-mono text-[10px] uppercase tracking-widest text-slate-500'>Message</span>
            <textarea className={`${inputClass} min-h-28 w-full`} value={message} maxLength={2000} onChange={e => setMessage(e.target.value)} />
          </label>
          <label className='mb-4 block'>
            <span className='mb-2 block font-mono text-[10px] uppercase tracking-widest text-slate-500'>Link (optional)</span>
            <input className={`${inputClass} w-full font-mono`} value={actionUrl} maxLength={300} placeholder='/courses' onChange={e => setActionUrl(e.target.value)} />
            {!linkOk && <span className='mt-1 block text-xs text-red-400'>Use a link inside the site that starts with /.</span>}
          </label>
          <button
            type='button'
            disabled={sending || title.trim().length < 3 || !message.trim() || !linkOk}
            onClick={() => void send()}
            className={`${buttonClass.primary} w-full justify-center py-2.5`}
          >
            <Send size={14} /> {sending ? "Sending…" : "Send announcement"}
          </button>
        </div>

        <div className={`${cardClass} overflow-hidden`}>
          <h2 className='px-6 pt-6 text-[15px] font-bold text-slate-100'>Sent announcements</h2>
          {!history && !error && <EmptyRow>Loading…</EmptyRow>}
          {history?.length === 0 && <EmptyRow>Nothing sent yet.</EmptyRow>}
          <ul className='divide-y divide-slate-800'>
            {history?.map(b => (
              <li key={b.id} className='px-6 py-4'>
                <div className='flex items-start justify-between gap-3'>
                  <div className='min-w-0'>
                    <p className='font-semibold text-slate-100'>{b.title}</p>
                    <p className='line-clamp-2 text-xs text-slate-400'>{b.message}</p>
                  </div>
                  <span className='shrink-0 rounded-full bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300'>{AUDIENCE_TEXT[b.audience]}</span>
                </div>
                <p className='mt-2 text-xs text-slate-500'>
                  {formatDateTime(b.createdAt)} · {b.recipientCount.toLocaleString()} sent · {b.readCount.toLocaleString()} read
                  {b.recipientCount > 0 ? ` (${Math.round((b.readCount / b.recipientCount) * 100)}%)` : ""}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
