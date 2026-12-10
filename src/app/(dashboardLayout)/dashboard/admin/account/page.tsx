"use client";

import { KeyRound } from "lucide-react";
import { useState } from "react";
import { apiClient } from "@/lib/api/client";
import { buttonClass, cardClass, Notice, PasswordInput } from "../AdminUi";
import { SectionHeader } from "../Components";

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none placeholder:text-slate-600 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/30";

const MIN_LENGTH = 8;
const MAX_LENGTH = 128;

/** Signed-in admin changes their own password (PATCH /admin/me/password). */
export default function AdminAccountPage() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (newPassword.length < MIN_LENGTH) {
      setError(`The new password must be at least ${MIN_LENGTH} characters.`);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("The new passwords don't match.");
      return;
    }
    if (newPassword === currentPassword) {
      setError("The new password must be different from the current one.");
      return;
    }
    setSaving(true);
    const r = await apiClient.patch("/admin/me/password", { currentPassword, newPassword });
    setSaving(false);
    if (!r.success) {
      setError(r.message ?? "Could not change your password.");
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setNotice("Your password has been changed. Use the new one next time you sign in.");
  };

  return (
    <div className='animate-[pageEnter_0.3s_ease-out]'>
      <SectionHeader title='My Account' sub='Change the password you use for the admin sign-in.' />
      {notice && <Notice tone='success'>{notice}</Notice>}

      <form onSubmit={event => void submit(event)} className={`${cardClass} max-w-lg p-6`}>
        <h2 className='text-base font-bold text-slate-100'>Change my password</h2>

        <label htmlFor='current-password' className='mt-5 block text-sm font-medium text-slate-200'>
          Current password
        </label>
        <PasswordInput
          id='current-password'
          required
          autoComplete='current-password'
          maxLength={MAX_LENGTH}
          value={currentPassword}
          onChange={e => setCurrentPassword(e.target.value)}
          wrapperClassName='mt-1.5'
          className={inputClass}
        />

        <label htmlFor='new-password' className='mt-4 block text-sm font-medium text-slate-200'>
          New password
        </label>
        <PasswordInput
          id='new-password'
          required
          autoComplete='new-password'
          minLength={MIN_LENGTH}
          maxLength={MAX_LENGTH}
          value={newPassword}
          onChange={e => setNewPassword(e.target.value)}
          wrapperClassName='mt-1.5'
          className={inputClass}
        />
        <p className='mt-1 text-xs text-slate-500'>At least {MIN_LENGTH} characters. A long passphrase is best.</p>

        <label htmlFor='confirm-password' className='mt-4 block text-sm font-medium text-slate-200'>
          Confirm new password
        </label>
        <PasswordInput
          id='confirm-password'
          required
          autoComplete='new-password'
          maxLength={MAX_LENGTH}
          value={confirmPassword}
          onChange={e => setConfirmPassword(e.target.value)}
          wrapperClassName='mt-1.5'
          className={inputClass}
        />

        {error && (
          <p role='alert' className='mt-4 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300'>
            {error}
          </p>
        )}

        <div className='mt-6 flex justify-end'>
          <button type='submit' disabled={saving} className={buttonClass.primary}>
            <KeyRound size={13} /> {saving ? "Saving…" : "Change password"}
          </button>
        </div>
      </form>
    </div>
  );
}
