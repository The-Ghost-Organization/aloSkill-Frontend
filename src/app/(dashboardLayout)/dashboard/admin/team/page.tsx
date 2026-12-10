"use client";

import { Check, KeyRound, Pencil, ShieldCheck, UserMinus, UserPlus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiClient } from "@/lib/api/client";
import { buttonClass, cardClass, EmptyRow, formatDateTime, Notice, PasswordInput } from "../AdminUi";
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
type AddResult = { created: boolean; inviteEmailSent: boolean; needsPassword: boolean };

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none placeholder:text-slate-600 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/30";

/** Full access, or only some areas of the admin panel. */
function AccessPicker({
  catalog,
  fullAccess,
  setFullAccess,
  selected,
  toggle,
}: {
  catalog: Catalog;
  fullAccess: boolean;
  setFullAccess: (value: boolean) => void;
  selected: Set<string>;
  toggle: (key: string) => void;
}) {
  return (
    <>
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
              <input type='checkbox' checked={selected.has(c.key)} onChange={() => toggle(c.key)} className='accent-orange-500' />
              {c.label}
            </label>
          ))}
        </fieldset>
      )}
    </>
  );
}

export default function AdminTeamPage() {
  const [admins, setAdmins] = useState<TeamMember[] | null>(null);
  const [catalog, setCatalog] = useState<Catalog>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<TeamMember | null>(null);
  const [fullAccess, setFullAccess] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [myPassword, setMyPassword] = useState("");
  const [addError, setAddError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<TeamMember | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [resetting, setResetting] = useState<TeamMember | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);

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

  const openAdd = () => {
    setAdding(true);
    setNewEmail("");
    setMyPassword("");
    setAddError(null);
    setFullAccess(true);
    setSelected(new Set());
  };

  const addAdmin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!fullAccess && selected.size === 0) {
      setAddError("Pick at least one area, or give full access.");
      return;
    }
    setSaving(true);
    setAddError(null);
    const email = newEmail.trim().toLowerCase();
    const r = await apiClient.post<AddResult>("/admin/team", {
      email,
      currentPassword: myPassword,
      fullAccess,
      permissions: fullAccess ? [] : [...selected],
    });
    setSaving(false);
    setMyPassword("");
    if (!r.success || !r.data) {
      setAddError(r.message ?? "Could not add the admin.");
      return;
    }
    const { created, inviteEmailSent, needsPassword } = r.data;
    setNotice(
      created
        ? inviteEmailSent
          ? `${email} is now an admin. We emailed them a link to set their password (valid 24 hours).`
          : `${email} is now an admin, but the invite email could not be sent. Ask them to use "Forgot password" on the sign-in page.`
        : needsPassword
          ? `${email} is now an admin. Their account has no password yet, so they should use "Forgot password" before signing in.`
          : `${email} is now an admin. They sign in to the admin panel with their current password.`
    );
    setError(null);
    setAdding(false);
    void load();
  };

  const openRemove = (a: TeamMember) => {
    setRemoving(a);
    setMyPassword("");
    setRemoveError(null);
  };

  const removeAdmin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!removing) return;
    setSaving(true);
    setRemoveError(null);
    const r = await apiClient.delete(`/admin/team/${removing.id}`, { currentPassword: myPassword });
    setSaving(false);
    setMyPassword("");
    if (!r.success) {
      setRemoveError(r.message ?? "Could not remove the admin.");
      return;
    }
    setNotice(`${removing.email} is no longer an admin and has been signed out of the admin panel.`);
    setError(null);
    setRemoving(null);
    void load();
  };

  const openReset = (a: TeamMember) => {
    setResetting(a);
    setMyPassword("");
    setResetError(null);
  };

  const sendReset = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!resetting) return;
    setSaving(true);
    setResetError(null);
    const r = await apiClient.post<{ emailSent: boolean }>(`/admin/team/${resetting.id}/reset-password`, {
      currentPassword: myPassword,
    });
    setSaving(false);
    setMyPassword("");
    if (!r.success || !r.data) {
      setResetError(r.message ?? "Could not start the password reset.");
      return;
    }
    if (r.data.emailSent) {
      setNotice(`We emailed ${resetting.email} a link to set a new password (valid 24 hours).`);
      setError(null);
    } else {
      setError(
        `The email to ${resetting.email} could not be sent. Check the server's email settings, or reset it from the server terminal.`
      );
    }
    setResetting(null);
  };

  const labelOf = (key: string) => catalog.find(c => c.key === key)?.label ?? key;

  return (
    <div className='animate-[pageEnter_0.3s_ease-out]'>
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <SectionHeader
          title='Admin Team'
          sub='Choose which parts of the admin panel each admin can use. Admins with full access can open everything and manage this page.'
        />
        {admins && (
          <button type='button' onClick={openAdd} className={buttonClass.primary}>
            <UserPlus size={14} /> Add admin
          </button>
        )}
      </div>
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
                      <div className='flex justify-end gap-2'>
                        <button type='button' onClick={() => open(a)} className={buttonClass.ghost}>
                          <Pencil size={13} /> Edit access
                        </button>
                        <button
                          type='button'
                          onClick={() => openReset(a)}
                          className={buttonClass.ghost}
                          aria-label={`Reset password for ${a.email}`}
                        >
                          <KeyRound size={13} /> Reset password
                        </button>
                        <button
                          type='button'
                          onClick={() => openRemove(a)}
                          className={buttonClass.danger}
                          aria-label={`Remove ${a.email} as admin`}
                        >
                          <UserMinus size={13} /> Remove
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <p className='mt-3 text-xs text-slate-500'>
        Use Add admin to give someone access by email. An existing student or instructor account becomes an admin and can
        then only sign in through the admin sign-in. You cannot change or remove your own access. To change your own
        password, open My Account.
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
            <AccessPicker
              catalog={catalog}
              fullAccess={fullAccess}
              setFullAccess={setFullAccess}
              selected={selected}
              toggle={toggle}
            />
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

      {adding && (
        <div className='fixed inset-0 z-100 flex items-center justify-center bg-black/60 p-4' onClick={() => setAdding(false)}>
          <form
            role='dialog'
            aria-modal='true'
            aria-labelledby='add-admin-title'
            onSubmit={event => void addAdmin(event)}
            className='max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6'
            onClick={e => e.stopPropagation()}
          >
            <h2 id='add-admin-title' className='text-lg font-bold text-slate-100'>
              Add an admin
            </h2>
            <p className='mt-1 text-xs text-slate-400'>
              If the email already has an Aloskill account, it becomes an admin and keeps its password. Otherwise we create
              the account and email them a link to set a password.
            </p>

            <label htmlFor='new-admin-email' className='mt-5 block text-sm font-medium text-slate-200'>
              Email
            </label>
            <input
              id='new-admin-email'
              type='email'
              required
              autoFocus
              autoComplete='off'
              maxLength={254}
              value={newEmail}
              onChange={e => setNewEmail(e.target.value)}
              placeholder='name@example.com'
              className={`mt-1.5 ${inputClass}`}
            />

            <AccessPicker
              catalog={catalog}
              fullAccess={fullAccess}
              setFullAccess={setFullAccess}
              selected={selected}
              toggle={toggle}
            />

            <label htmlFor='confirm-own-password' className='mt-5 block text-sm font-medium text-slate-200'>
              Your password
            </label>
            <PasswordInput
              id='confirm-own-password'
              required
              autoComplete='current-password'
              maxLength={128}
              value={myPassword}
              onChange={e => setMyPassword(e.target.value)}
              wrapperClassName='mt-1.5'
              className={inputClass}
            />
            <p className='mt-1 text-xs text-slate-500'>Needed to confirm it&apos;s really you adding an admin.</p>

            {addError && (
              <p role='alert' className='mt-4 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300'>
                {addError}
              </p>
            )}

            <div className='mt-6 flex justify-end gap-2'>
              <button type='button' onClick={() => setAdding(false)} className={buttonClass.ghost}>
                Cancel
              </button>
              <button type='submit' disabled={saving} className={buttonClass.primary}>
                <UserPlus size={13} /> {saving ? "Adding…" : "Add admin"}
              </button>
            </div>
          </form>
        </div>
      )}

      {resetting && (
        <div className='fixed inset-0 z-100 flex items-center justify-center bg-black/60 p-4' onClick={() => setResetting(null)}>
          <form
            role='dialog'
            aria-modal='true'
            aria-labelledby='reset-admin-title'
            onSubmit={event => void sendReset(event)}
            className='w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6'
            onClick={e => e.stopPropagation()}
          >
            <h2 id='reset-admin-title' className='text-lg font-bold text-slate-100'>
              Reset password for {resetting.name}?
            </h2>
            <ul className='mt-3 list-disc space-y-1 pl-5 text-sm text-slate-400'>
              <li>We email {resetting.email} a link to set a new password. It works for 24 hours.</li>
              <li>Their current password keeps working until they use the link.</li>
            </ul>

            <label htmlFor='reset-own-password' className='mt-5 block text-sm font-medium text-slate-200'>
              Your password
            </label>
            <PasswordInput
              id='reset-own-password'
              required
              autoFocus
              autoComplete='current-password'
              maxLength={128}
              value={myPassword}
              onChange={e => setMyPassword(e.target.value)}
              wrapperClassName='mt-1.5'
              className={inputClass}
            />

            {resetError && (
              <p role='alert' className='mt-4 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300'>
                {resetError}
              </p>
            )}

            <div className='mt-6 flex justify-end gap-2'>
              <button type='button' onClick={() => setResetting(null)} className={buttonClass.ghost}>
                Cancel
              </button>
              <button type='submit' disabled={saving} className={buttonClass.primary}>
                <KeyRound size={13} /> {saving ? "Sending…" : "Send reset link"}
              </button>
            </div>
          </form>
        </div>
      )}

      {removing && (
        <div className='fixed inset-0 z-100 flex items-center justify-center bg-black/60 p-4' onClick={() => setRemoving(null)}>
          <form
            role='dialog'
            aria-modal='true'
            aria-labelledby='remove-admin-title'
            onSubmit={event => void removeAdmin(event)}
            className='w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6'
            onClick={e => e.stopPropagation()}
          >
            <h2 id='remove-admin-title' className='text-lg font-bold text-slate-100'>
              Remove {removing.name} as admin?
            </h2>
            <ul className='mt-3 list-disc space-y-1 pl-5 text-sm text-slate-400'>
              <li>They lose access to the admin panel and are signed out of it.</li>
              <li>Their account stays. If admin was their only role, it becomes a normal student account.</li>
              <li>You can add them back later with Add admin.</li>
            </ul>

            <label htmlFor='remove-own-password' className='mt-5 block text-sm font-medium text-slate-200'>
              Your password
            </label>
            <PasswordInput
              id='remove-own-password'
              required
              autoFocus
              autoComplete='current-password'
              maxLength={128}
              value={myPassword}
              onChange={e => setMyPassword(e.target.value)}
              wrapperClassName='mt-1.5'
              className={inputClass}
            />

            {removeError && (
              <p role='alert' className='mt-4 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300'>
                {removeError}
              </p>
            )}

            <div className='mt-6 flex justify-end gap-2'>
              <button type='button' onClick={() => setRemoving(null)} className={buttonClass.ghost}>
                Cancel
              </button>
              <button type='submit' disabled={saving} className={buttonClass.danger}>
                <UserMinus size={13} /> {saving ? "Removing…" : "Remove admin"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
