"use client";

import { useSessionContext } from "@/app/contexts/SessionContext";
import { apiClient } from "@/lib/api/client";
import { DISTRICT_NAMES } from "@/lib/seller/districts";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, Store } from "lucide-react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

type Form = {
  contactName: string;
  phoneNumber: string;
  email: string;
  password: string;
  shopName: string;
  address: string;
  district: string;
};

const empty: Form = {
  contactName: "",
  phoneNumber: "",
  email: "",
  password: "",
  shopName: "",
  address: "",
  district: "",
};

const input =
  "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100 disabled:bg-slate-100";
const label = "block text-sm font-medium text-slate-700";

/** Same rules as the server (seller.logic.ts). */
function check(form: Form, needsPassword: boolean): Partial<Record<keyof Form, string>> {
  const errors: Partial<Record<keyof Form, string>> = {};
  if (form.contactName.trim().length < 3) errors.contactName = "Enter your full name.";
  const phone = form.phoneNumber.replace(/[\s-]/g, "").replace(/^(\+?88)(?=01)/, "");
  if (!/^01[3-9]\d{8}$/.test(phone)) errors.phoneNumber = "Enter an 11-digit mobile number, like 01712345678.";
  if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) errors.email = "Enter a valid email address.";
  if (needsPassword) {
    if (form.password.length < 8) errors.password = "Use at least 8 characters.";
    else if (!/[A-Z]/.test(form.password) || !/[a-z]/.test(form.password) || !/[0-9]/.test(form.password))
      errors.password = "Use upper and lower case letters and a number.";
  }
  if (form.address.trim().length < 5) errors.address = "Enter your shop or business address.";
  if (!form.district) errors.district = "Choose your district.";
  return errors;
}

export default function SellerSignupForm() {
  const router = useRouter();
  const { update } = useSession();
  const { user, isAuthenticated } = useSessionContext();
  const [form, setForm] = useState<Form>(empty);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [apiError, setApiError] = useState("");
  const [done, setDone] = useState(false);

  const roles: string[] = Array.isArray(user?.role) ? user.role : [];
  const alreadySeller = roles.includes("SELLER");

  useEffect(() => {
    if (user?.email) setForm(f => ({ ...f, email: user.email as string, contactName: f.contactName || user.name || "" }));
  }, [user]);

  const set = (key: keyof Form, value: string) => {
    setForm(f => ({ ...f, [key]: value }));
    setErrors(e => ({ ...e, [key]: undefined }));
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    setApiError("");
    const found = check(form, !isAuthenticated);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    const response = await apiClient.post<{ redirectToVerificationPage?: boolean }>("/auth/register-seller", {
      contactName: form.contactName.trim(),
      phoneNumber: form.phoneNumber.trim(),
      email: form.email.trim(),
      ...(isAuthenticated ? {} : { password: form.password }),
      shopName: form.shopName.trim() || null,
      address: form.address.trim(),
      district: form.district,
    });
    setBusy(false);
    if (!response.success) {
      const fieldErrors = (response.errors ?? []) as { path?: (string | number)[]; message?: string }[];
      const mapped: Partial<Record<keyof Form, string>> = {};
      for (const err of fieldErrors) {
        const key = err.path?.[err.path.length - 1];
        if (typeof key === "string" && key in empty && err.message) mapped[key as keyof Form] = err.message;
      }
      setErrors(mapped);
      setApiError(response.message || "Your application could not be sent. Please try again.");
      return;
    }
    setDone(true);
    if (response.data?.redirectToVerificationPage) {
      router.push("/auth/verification-sent");
      return;
    }
    // Signed-in user: refresh the session so the new seller role is in it.
    await update();
    router.push("/dashboard/seller");
  }

  if (alreadySeller) {
    return (
      <div className='mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm'>
        <Store className='mx-auto h-10 w-10 text-orange-500' />
        <h1 className='mt-3 text-xl font-bold text-slate-900'>You already have a seller account</h1>
        <p className='mt-2 text-sm text-slate-600'>Manage your products, offers and sales from your seller dashboard.</p>
        <Link
          href='/dashboard/seller'
          className='mt-5 inline-flex rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600'
        >
          Open seller dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className='mx-auto grid max-w-5xl gap-8 lg:grid-cols-[1fr_1.2fr]'>
      <section className='rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 p-7 text-white shadow-lg'>
        <Store className='h-10 w-10' />
        <h1 className='mt-4 text-2xl font-bold leading-tight'>Join as an educational tools seller</h1>
        <p className='mt-3 text-sm text-orange-50'>
          Sell books, stationery, pens, educational toys and learning tools to Aloskill&apos;s learners.
        </p>
        <ol className='mt-6 space-y-3 text-sm'>
          {[
            "Fill in this short form and verify your email.",
            "Aloskill reviews your shop, usually with a quick phone call.",
            "Add your products. Each one is checked by Aloskill before it goes on sale.",
            "Send your stock to Aloskill. We pack, deliver and collect payment.",
            "Your earnings are paid to bKash, Nagad or your bank account.",
          ].map((step, i) => (
            <li key={step} className='flex gap-3'>
              <span className='flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/20 text-xs font-bold'>
                {i + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
        <p className='mt-6 text-xs text-orange-100'>
          Want to teach courses or publish your own books instead?{" "}
          <Link href='/auth/creator-signup' className='font-semibold underline'>
            Become a creator
          </Link>
          .
        </p>
      </section>

      <form onSubmit={submit} noValidate className='rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7'>
        {done ? (
          <div className='flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700'>
            <CheckCircle2 className='h-4 w-4' /> Application sent. Taking you to the next step…
          </div>
        ) : null}
        {apiError ? (
          <div role='alert' className='mb-4 flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700'>
            <AlertCircle className='mt-0.5 h-4 w-4 shrink-0' /> {apiError}
          </div>
        ) : null}

        <div className='grid gap-4 sm:grid-cols-2'>
          <Field label='Your name' error={errors.contactName}>
            <input className={input} value={form.contactName} onChange={e => set("contactName", e.target.value)} autoComplete='name' />
          </Field>
          <Field label='Mobile number' error={errors.phoneNumber}>
            <input
              className={input}
              value={form.phoneNumber}
              onChange={e => set("phoneNumber", e.target.value)}
              inputMode='tel'
              autoComplete='tel'
              placeholder='01XXXXXXXXX'
            />
          </Field>
          <Field label='Email' error={errors.email}>
            <input
              className={input}
              type='email'
              value={form.email}
              onChange={e => set("email", e.target.value)}
              autoComplete='email'
              disabled={isAuthenticated}
            />
          </Field>
          {isAuthenticated ? (
            <p className='self-end pb-2 text-xs text-slate-500'>You&apos;re signed in, so your shop is added to this account.</p>
          ) : (
            <Field label='Password' error={errors.password}>
              <div className='relative'>
                <input
                  className={`${input} pr-10`}
                  type={showPassword ? "text" : "password"}
                  value={form.password}
                  onChange={e => set("password", e.target.value)}
                  autoComplete='new-password'
                />
                <button
                  type='button'
                  onClick={() => setShowPassword(v => !v)}
                  className='absolute right-3 top-1/2 mt-0.5 -translate-y-1/2 text-slate-400 hover:text-slate-600'
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className='h-4 w-4' /> : <Eye className='h-4 w-4' />}
                </button>
              </div>
            </Field>
          )}
          <div className='sm:col-span-2'>
            <Field label='Shop or company name (optional)' error={errors.shopName}>
              <input
                className={input}
                value={form.shopName}
                onChange={e => set("shopName", e.target.value)}
                placeholder='Shown to buyers as "Sold by"'
                autoComplete='organization'
              />
            </Field>
          </div>
          <div className='sm:col-span-2'>
            <Field label='Address' error={errors.address}>
              <input
                className={input}
                value={form.address}
                onChange={e => set("address", e.target.value)}
                placeholder='House, road, area'
                autoComplete='street-address'
              />
            </Field>
          </div>
          <Field label='District' error={errors.district}>
            <select className={input} value={form.district} onChange={e => set("district", e.target.value)}>
              <option value=''>Choose…</option>
              {DISTRICT_NAMES.map(name => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <button
          type='submit'
          disabled={busy || done}
          className='mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 py-3 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:opacity-60'
        >
          {busy ? <Loader2 className='h-4 w-4 animate-spin' /> : null}
          Join as a seller
        </button>
        <p className='mt-3 text-center text-xs text-slate-500'>
          By joining you agree to Aloskill&apos;s{" "}
          <Link href='/terms' className='underline'>
            terms
          </Link>
          . Already have an account?{" "}
          <Link href='/auth/signin?callbackUrl=/auth/seller-signup' className='font-semibold text-orange-600'>
            Sign in first
          </Link>
          .
        </p>
      </form>
    </div>
  );
}

function Field({ label: text, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className='block'>
      <span className={label}>{text}</span>
      {children}
      {error ? <span className='mt-1 block text-xs text-red-600'>{error}</span> : null}
    </label>
  );
}
