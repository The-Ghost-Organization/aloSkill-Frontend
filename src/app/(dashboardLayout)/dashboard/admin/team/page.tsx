"use client";

import { Check, Pencil, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiClient } from "@/lib/api/client";
import { buttonClass, cardClass, EmptyRow, formatDateTime, Notice } from "../AdminUi";
import { Avatar, SectionHeader } from "../Components";

type TeamMember = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  status: string;
  isYou: boolean;
  fullAccess: boolean;
  permissions: string[];
  updatedAt: string | null;
};
type Catalog = { key: string; label: string }[];

export default function AdminTeamPage() {
  const [admins, setAdmins] = useState<TeamMember[] | null>(null);
  const [catalog, setCatalog] = useState<Catalog>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<TeamMember | null>(null);
  const [fullAccess, setFullAccess] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const r = await apiClient.get<{ admins: TeamMember[]; catalog: Catalog }>("/admin/team");
    if (r.success && r.data) {
      setAdmins(r.data.admins);
      setCatalog(r.data.catalog);
      setError(null);
    } else setError(r.message ?? "Could not load the admin team.");
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const open = (a: TeamMember) => {
    setEditing(a);
    setFullAccess(a.fullAccess);
    setSelected(new Set(a.fullAccess ? [] : a.permissions));
  };

  const toggle = (key: string) =>
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const save = async () => {
    if (!editing) return;
    setSaving(true);
    const r = await apiClient.patch(`/admin/team/${editing.id}`, {
      fullAccess,
      permissions: fullAccess ? [] : [...selected],
    });
    setSaving(false);
    if (!r.success) {
      setError(r.message ?? "Could not update access.");
      return;
    }
    setNotice(`Access updated for ${editing.name}.`);
    setEditing(null);
    void load();
  };

  const labelOf = (key: string) => catalog.find(c => c.key === key)?.label ?? key;

  return (
    <div className='animate-[pageEnter_0.3s_ease-out]'>
      <SectionHeader
        title='Admin Team'
        sub='Choose which parts of the admin panel each admin can use. Admins with full access can open everything and manage this page.'
      />
      {notice && <Notice tone='success'>{notice}</Notice>}
      {error && <Notice tone='error'>{error}</Notice>}

      <div className={`${cardClass} overflow-x-auto`}>
        {!admins && !error && <EmptyRow>Loading admins…</EmptyRow>}
        {admins?.length === 0 && <EmptyRow>No admins found.</EmptyRow>}
        {admins && admins.length > 0 && (
          <table className='w-full min-w-[720px] text-left text-sm'>
            <thead className='border-b border-slate-800 font-mono text-[10px] uppercase tracking-widest text-slate-500'>
              <tr>
                <th className='px-5 py-3 font-medium'>Admin</th>
                <th className='px-3 py-3 font-medium'>Access</th>
                <th className='px-3 py-3 font-medium'>Changed</th>
                <th className='px-5 py-3' />
              </tr>
            </thead>
            <tbody>
              {admins.map(a => (
                <tr key={a.id} className='border-b border-slate-800/70 align-top last:border-0'>
                  <td className='px-5 py-3'>
                    <div className='flex items-center gap-3'>
                      <Avatar name={a.name} size={32} />
                      <div className='min-w-0'>
                        <div className='font-semibold text-slate-100'>
                          {a.name}
                          {a.isYou && <span className='ml-2 text-xs font-normal text-slate-500'>(you)</span>}
                        </div>
                        <div className='truncate text-xs text-slate-500'>{a.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className='px-3 py-3'>
                    {a.fullAccess ? (
                      <span className='inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs text-emerald-400'>
                        <ShieldCheck size={12} /> Full access
                      </span>
                    ) : a.permissions.length === 0 ? (
                      <span className='text-xs text-slate-500'>Dashboard only</span>
                    ) : (
                      <div className='flex max-w-md flex-wrap gap-1'>
                        {a.permissions.map(p => (
                          <span key={p} className='rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300'>
                            {labelOf(p)}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className='px-3 py-3 text-xs text-slate-400'>{a.updatedAt ? formatDateTime(a.updatedAt) : "Never"}</td>
                  <td className='px-5 py-3 text-right'>
                    {!a.isYou && (
                      <button type='button' onClick={() => open(a)} className={buttonClass.ghost}>
                        <Pencil size={13} /> Edit access
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <p className='mt-3 text-xs text-slate-500'>
        To add an admin, give the user the Admin role from Users. New admins start with full access. You cannot change
        your own access.
      </p>

      {editing && (
        <div className='fixed inset-0 z-100 flex items-center justify-center bg-black/60 p-4' onClick={() => setEditing(null)}>
          <div
            role='dialog'
            aria-modal='true'
            aria-labelledby='access-title'
            className='max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6'
            onClick={e => e.stopPropagation()}
          >
            <h2 id='access-title' className='text-lg font-bold text-slate-100'>
              Access for {editing.name}
            </h2>
            <div className='mt-4 grid gap-2'>
              <label className='flex cursor-pointer items-start gap-3 rounded-lg border border-slate-800 p-3'>
                <input type='radio' checked={fullAccess} onChange={() => setFullAccess(true)} className='mt-1 accent-orange-500' />
                <span>
                  <span className='block text-sm font-semibold text-slate-100'>Full access</span>
                  <span className='text-xs text-slate-400'>Everything, including this team page.</span>
                </span>
              </label>
              <label className='flex cursor-pointer items-start gap-3 rounded-lg border border-slate-800 p-3'>
                <input type='radio' checked={!fullAccess} onChange={() => setFullAccess(false)} className='mt-1 accent-orange-500' />
                <span>
                  <span className='block text-sm font-semibold text-slate-100'>Only selected areas</span>
                  <span className='text-xs text-slate-400'>The dashboard is always available.</span>
                </span>
              </label>
            </div>
            {!fullAccess && (
              <fieldset className='mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2'>
                <legend className='mb-2 font-mono text-[10px] uppercase tracking-widest text-slate-500'>Areas</legend>
                {catalog.map(c => (
                  <label key={c.key} className='flex cursor-pointer items-center gap-2 text-sm text-slate-300'>
                    <input
                      type='checkbox'
                      checked={selected.has(c.key)}
                      onChange={() => toggle(c.key)}
                      className='accent-orange-500'
                    />
                    {c.label}
                  </label>
                ))}
              </fieldset>
            )}
            <div className='mt-6 flex justify-end gap-2'>
              <button type='button' onClick={() => setEditing(null)} className={buttonClass.ghost}>
                Cancel
              </button>
              <button type='button' disabled={saving} onClick={() => void save()} className={buttonClass.primary}>
                <Check size={13} /> {saving ? "Saving…" : "Save access"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
