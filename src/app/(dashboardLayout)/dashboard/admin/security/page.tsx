"use client";

import { LogOut, Search, ShieldAlert } from "lucide-react";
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
import { Badge, SectionHeader } from "../Components";

type UserRef = { id: string; email: string; name: string; roles: string[] } | null;
type Summary = {
  activeSessions: number;
  suspiciousSessions: number;
  compromisedSessions: number;
  auditEvents24h: number;
  securityEvents24h: number;
};
type Session = {
  id: string;
  deviceType: string;
  browser: string | null;
  os: string | null;
  ipAddress: string | null;
  country: string | null;
  city: string | null;
  isActive: boolean;
  suspicious: boolean;
  isCompromised: boolean;
  lastActivity: string;
  createdAt: string;
  user: UserRef;
};
type AuditLog = {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  ipAddress: string | null;
  timestamp: string;
  changesBefore: unknown;
  changesAfter: unknown;
  user: UserRef;
};
type Page<T> = { items: T[]; pagination: Pagination; actions?: string[] };

const SESSION_FILTERS = [
  ["active", "Active"],
  ["suspicious", "Suspicious"],
  ["compromised", "Compromised"],
  ["all", "All"],
] as const;

const humanize = (value: string) => value.toLowerCase().replaceAll("_", " ");

function SessionsTab({ onChanged }: { onChanged: () => void }) {
  const [status, setStatus] = useState<(typeof SESSION_FILTERS)[number][0]>("active");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page<Session> | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const q = useDebounced(search);

  const load = useCallback(async () => {
    const r = await apiClient.get<Page<Session>>(`/admin/sessions${toQuery({ status, search: q, page, limit: 15 })}`);
    if (r.success && r.data) setData(r.data);
    else setNotice({ tone: "error", text: r.message ?? "Could not load sessions." });
  }, [status, q, page]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => setPage(1), [status, q]);

  const end = async (path: string, key: string, confirmText: string) => {
    if (!window.confirm(confirmText)) return;
    setBusy(key);
    const r = await apiClient.post<{ ended: number }>(path, {});
    setBusy(null);
    if (!r.success) {
      setNotice({ tone: "error", text: r.message ?? "Could not end the session." });
      return;
    }
    setNotice({
      tone: "success",
      text: `Ended ${r.data?.ended ?? 0} session(s). The user must sign in again once their current access token expires.`,
    });
    void load();
    onChanged();
  };

  return (
    <>
      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
      <div className='mb-4 flex flex-wrap items-end gap-3'>
        <label className='flex min-w-[220px] flex-1 flex-col gap-1'>
          <span className='font-mono text-[10px] uppercase tracking-widest text-slate-500'>User</span>
          <span className='relative'>
            <Search size={14} className='pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500' />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder='Name or email' className={`${inputClass} w-full pl-8`} />
          </span>
        </label>
        <FilterSelect label='Status' value={status} options={SESSION_FILTERS} onChange={setStatus} />
      </div>
      <div className={cardClass}>
        <div className='relative overflow-x-auto'>
          {!data && <EmptyRow>Loading sessions…</EmptyRow>}
          {data && data.items.length === 0 && <EmptyRow>No sessions match these filters.</EmptyRow>}
          {data && data.items.length > 0 && (
            <table className='w-full min-w-[760px] text-left text-sm'>
              <thead className='border-b border-slate-800 font-mono text-[10px] uppercase tracking-widest text-slate-500'>
                <tr>
                  <th className='px-5 py-3 font-medium'>User</th>
                  <th className='px-3 py-3 font-medium'>Device</th>
                  <th className='px-3 py-3 font-medium'>IP / location</th>
                  <th className='px-3 py-3 font-medium'>Last active</th>
                  <th className='px-3 py-3 font-medium'>Flags</th>
                  <th className='px-5 py-3 font-medium text-right'>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map(s => (
                  <tr key={s.id} className='border-b border-slate-800/70 last:border-0'>
                    <td className='px-5 py-3'>
                      <div className='font-semibold text-slate-100'>{s.user?.name ?? "Unknown"}</div>
                      <div className='text-xs text-slate-500'>{s.user?.email}</div>
                    </td>
                    <td className='px-3 py-3 text-slate-300'>
                      {[s.browser, s.os].filter(Boolean).join(" · ") || humanize(s.deviceType)}
                      <div className='text-xs text-slate-500'>{humanize(s.deviceType)}</div>
                    </td>
                    <td className='px-3 py-3 text-slate-300'>
                      {s.ipAddress ?? "—"}
                      <div className='text-xs text-slate-500'>{[s.city, s.country].filter(Boolean).join(", ") || "—"}</div>
                    </td>
                    <td className='px-3 py-3 text-slate-300'>{formatDateTime(s.lastActivity)}</td>
                    <td className='px-3 py-3'>
                      <div className='flex flex-wrap gap-1'>
                        {s.isCompromised && <Badge variant='red'>Compromised</Badge>}
                        {s.suspicious && <Badge variant='gold'>Suspicious</Badge>}
                        {!s.isActive && <Badge variant='gray'>Ended</Badge>}
                        {s.isActive && !s.suspicious && !s.isCompromised && <Badge variant='green'>OK</Badge>}
                      </div>
                    </td>
                    <td className='px-5 py-3'>
                      <div className='flex justify-end gap-2'>
                        {s.isActive && (
                          <button
                            type='button'
                            className={buttonClass.ghost}
                            disabled={busy !== null}
                            onClick={() => void end(`/admin/sessions/${s.id}/revoke`, s.id, "End this session?")}
                          >
                            <LogOut size={12} /> End
                          </button>
                        )}
                        {s.user && (
                          <button
                            type='button'
                            className={buttonClass.danger}
                            disabled={busy !== null}
                            onClick={() =>
                              void end(
                                `/admin/users/${s.user?.id}/revoke-sessions`,
                                `user-${s.id}`,
                                `Sign ${s.user?.email} out of every device?`
                              )
                            }
                          >
                            End all
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <Pager pagination={data?.pagination ?? null} onPage={setPage} />
        </div>
      </div>
    </>
  );
}

function AuditTab() {
  const [action, setAction] = useState("");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page<AuditLog> | null>(null);
  const [actions, setActions] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const q = useDebounced(search);

  const load = useCallback(async () => {
    const r = await apiClient.get<Page<AuditLog>>(`/admin/audit-logs${toQuery({ action, search: q, from, to, page, limit: 20 })}`);
    if (r.success && r.data) {
      setData(r.data);
      if (r.data.actions) setActions(r.data.actions);
      setError(null);
    } else setError(r.message ?? "Could not load the audit log.");
  }, [action, q, from, to, page]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => setPage(1), [action, q, from, to]);

  const actionOptions = [["", "All actions"] as const, ...actions.map(a => [a, humanize(a)] as const)];

  return (
    <>
      {error && <Notice tone='error'>{error}</Notice>}
      <div className='mb-4 flex flex-wrap items-end gap-3'>
        <label className='flex min-w-[200px] flex-1 flex-col gap-1'>
          <span className='font-mono text-[10px] uppercase tracking-widest text-slate-500'>User</span>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder='Name or email' className={inputClass} />
        </label>
        <FilterSelect label='Action' value={action} options={actionOptions} onChange={setAction} />
        <label className='flex flex-col gap-1'>
          <span className='font-mono text-[10px] uppercase tracking-widest text-slate-500'>From</span>
          <input type='date' value={from} onChange={e => setFrom(e.target.value)} className={inputClass} />
        </label>
        <label className='flex flex-col gap-1'>
          <span className='font-mono text-[10px] uppercase tracking-widest text-slate-500'>To</span>
          <input type='date' value={to} onChange={e => setTo(e.target.value)} className={inputClass} />
        </label>
      </div>
      <div className={cardClass}>
        <div className='relative'>
          {!data && !error && <EmptyRow>Loading audit log…</EmptyRow>}
          {data && data.items.length === 0 && <EmptyRow>No events match these filters.</EmptyRow>}
          {data?.items.map(log => (
            <div key={log.id} className='border-b border-slate-800/70 px-5 py-3 last:border-0'>
              <button
                type='button'
                onClick={() => setOpen(open === log.id ? null : log.id)}
                className='flex w-full flex-wrap items-center justify-between gap-2 text-left'
                aria-expanded={open === log.id}
              >
                <span className='min-w-0'>
                  <span className='font-semibold capitalize text-slate-100'>{humanize(log.action)}</span>
                  <span className='ml-2 text-xs text-slate-500'>
                    {humanize(log.entityType)} {log.entityId.slice(0, 8)}
                  </span>
                  <span className='block text-xs text-slate-400'>
                    {log.user ? `${log.user.name} (${log.user.email})` : "System"}
                    {log.ipAddress ? ` · ${log.ipAddress}` : ""}
                  </span>
                </span>
                <span className='text-xs text-slate-500'>{formatDateTime(log.timestamp)}</span>
              </button>
              {open === log.id && (
                <div className='mt-3 grid gap-3 md:grid-cols-2'>
                  {(["changesBefore", "changesAfter"] as const).map(key => (
                    <div key={key}>
                      <div className='mb-1 font-mono text-[10px] uppercase tracking-widest text-slate-500'>
                        {key === "changesBefore" ? "Before" : "After"}
                      </div>
                      <pre className='max-h-60 overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-3 text-[11px] text-slate-300'>
                        {log[key] ? JSON.stringify(log[key], null, 2) : "—"}
                      </pre>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
          <Pager pagination={data?.pagination ?? null} onPage={setPage} />
        </div>
      </div>
    </>
  );
}

export default function SecurityPage() {
  const [tab, setTab] = useState<"sessions" | "audit">("sessions");
  const [summary, setSummary] = useState<Summary | null>(null);

  const loadSummary = useCallback(async () => {
    const r = await apiClient.get<Summary>("/admin/security/summary");
    if (r.success && r.data) setSummary(r.data);
  }, []);
  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const v = (n: number | undefined) => (n === undefined ? "…" : n.toLocaleString());

  return (
    <div className='animate-[pageEnter_0.3s_ease-out]'>
      <SectionHeader title='Security' sub='Signed-in devices and the audit trail of admin and account actions.' />
      <div className='mb-6 grid grid-cols-2 gap-3.5 xl:grid-cols-5'>
        <StatTile label='Active sessions' value={v(summary?.activeSessions)} />
        <StatTile label='Suspicious' value={v(summary?.suspiciousSessions)} tone='text-amber-400' />
        <StatTile label='Compromised' value={v(summary?.compromisedSessions)} tone='text-red-400' />
        <StatTile label='Audit events (24h)' value={v(summary?.auditEvents24h)} tone='text-slate-200' />
        <StatTile label='Video security (24h)' value={v(summary?.securityEvents24h)} tone='text-purple-400' />
      </div>
      <div role='tablist' className='mb-4 flex gap-2'>
        {(
          [
            ["sessions", "Sessions"],
            ["audit", "Audit log"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            role='tab'
            type='button'
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
              tab === id ? "bg-orange-500/15 text-orange-300" : "text-slate-400 hover:bg-slate-800"
            }`}
          >
            {id === "sessions" && <ShieldAlert size={14} className='mr-1.5 inline' />}
            {label}
          </button>
        ))}
      </div>
      {tab === "sessions" ? <SessionsTab onChanged={() => void loadSummary()} /> : <AuditTab />}
    </div>
  );
}
