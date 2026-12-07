"use client";

import logo from "../../../../../../public/images/aloskill-logo.jpg";
import { motion, MotionConfig } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { signIn } from "next-auth/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, type KeyboardEvent, useId, useRef, useState } from "react";

type Props = {
  callbackUrl: string;
  sessionExpired: boolean;
  signedInAsOther: string | null;
};

// Messages the API sends on purpose; anything else is shown as a generic error
// so internal details never reach the page.
const KNOWN_MESSAGES = [
  "Invalid email or password",
  "Too many failed attempts. Please try again later.",
  "This account is suspended or deactivated",
  "Please verify your email first",
  "Signed in on too many devices",
  "Email and password required",
  "Network error. Please check your connection.",
];

const toFriendlyError = (raw: string | null | undefined): string => {
  if (!raw) return "Something went wrong. Please try again.";
  if (raw === "CredentialsSignin") return "Invalid email or password";
  const known = KNOWN_MESSAGES.find(message => raw.startsWith(message));
  return known ? raw : "Something went wrong. Please try again.";
};

export default function AdminLoginForm({ callbackUrl, sessionExpired, signedInAsOther }: Props) {
  const router = useRouter();
  const emailId = useId();
  const passwordId = useId();
  const errorId = useId();
  const passwordRef = useRef<HTMLInputElement>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trackCapsLock = (event: KeyboardEvent<HTMLInputElement>) => {
    setCapsLock(event.getModifierState?.("CapsLock") ?? false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isLoading) return;
    setError(null);
    setIsLoading(true);

    try {
      const result = await signIn("credentials", {
        email: email.trim(),
        password,
        role: "admin",
        redirect: false,
      });

      if (!result || result.error) {
        setError(toFriendlyError(result?.error));
        setPassword("");
        passwordRef.current?.focus();
        setIsLoading(false);
        return;
      }

      // Keep the button busy while the dashboard loads.
      router.replace(callbackUrl);
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
      setIsLoading(false);
    }
  };

  return (
    <MotionConfig reducedMotion='user'>
      <main className='relative min-h-screen overflow-hidden bg-navy-deep px-4 py-10 flex items-center justify-center'>
        {/* Soft brand glows */}
        <div
          aria-hidden='true'
          className='pointer-events-none absolute -top-40 -right-32 h-[28rem] w-[28rem] rounded-full bg-orange/20 blur-3xl'
        />
        <div
          aria-hidden='true'
          className='pointer-events-none absolute -bottom-40 -left-32 h-[26rem] w-[26rem] rounded-full bg-blue/10 blur-3xl'
        />

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className='relative z-10 w-full max-w-md'
        >
          <div className='rounded-2xl border border-white/10 bg-white shadow-2xl shadow-black/40'>
            <div className='px-6 pt-8 pb-6 sm:px-10 sm:pt-10'>
              <div className='flex items-center justify-between'>
                <Image
                  src={logo}
                  alt='Aloskill'
                  priority
                  className='h-auto w-28 object-contain'
                  sizes='112px'
                />
                <span className='inline-flex items-center gap-1.5 rounded-full bg-navy/5 px-3 py-1 text-xs font-semibold text-navy'>
                  <ShieldCheck
                    className='h-3.5 w-3.5 text-orange-dark'
                    aria-hidden='true'
                  />
                  Admin
                </span>
              </div>

              <h1 className='mt-8 text-2xl font-bold tracking-tight text-navy'>Sign in to the admin panel</h1>
              <p className='mt-1.5 text-sm text-muted'>For Aloskill staff only. Every sign-in is recorded.</p>

              {sessionExpired && !error && (
                <div
                  role='status'
                  className='mt-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900'
                >
                  <Clock
                    className='mt-0.5 h-4 w-4 shrink-0'
                    aria-hidden='true'
                  />
                  <p>Your admin session has ended. Please sign in again to continue.</p>
                </div>
              )}

              {signedInAsOther && !error && (
                <div
                  role='status'
                  className='mt-6 rounded-xl border border-navy/10 bg-navy/5 p-3 text-sm text-navy'
                >
                  You&apos;re signed in as <span className='font-semibold break-all'>{signedInAsOther}</span>,
                  which isn&apos;t an admin account. Signing in here switches to the admin account.
                </div>
              )}

              <div
                aria-live='assertive'
                className='empty:hidden mt-6'
              >
                {error && (
                  <div
                    id={errorId}
                    role='alert'
                    className='flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800'
                  >
                    <AlertCircle
                      className='mt-0.5 h-4 w-4 shrink-0 text-red-600'
                      aria-hidden='true'
                    />
                    <p className='font-medium'>{error}</p>
                  </div>
                )}
              </div>

              <form
                onSubmit={handleSubmit}
                className='mt-6 space-y-5'
              >
                <div className='space-y-1.5'>
                  <label
                    htmlFor={emailId}
                    className='block text-sm font-medium text-navy'
                  >
                    Email
                  </label>
                  <div className='relative'>
                    <Mail
                      className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-soft'
                      aria-hidden='true'
                    />
                    <input
                      id={emailId}
                      name='email'
                      type='email'
                      inputMode='email'
                      autoComplete='username'
                      autoCapitalize='none'
                      spellCheck={false}
                      autoFocus
                      required
                      maxLength={254}
                      value={email}
                      onChange={event => setEmail(event.target.value)}
                      aria-invalid={!!error}
                      aria-describedby={error ? errorId : undefined}
                      placeholder='you@aloskill.com'
                      className='h-11 w-full rounded-lg border border-zinc-300 bg-white pl-10 pr-3 text-sm text-navy outline-none transition placeholder:text-soft focus:border-orange focus:ring-2 focus:ring-orange/30 aria-invalid:border-red-300'
                    />
                  </div>
                </div>

                <div className='space-y-1.5'>
                  <div className='flex items-center justify-between'>
                    <label
                      htmlFor={passwordId}
                      className='block text-sm font-medium text-navy'
                    >
                      Password
                    </label>
                    <Link
                      href='/auth/forgot-password'
                      className='text-xs font-medium text-muted underline-offset-4 hover:text-orange-dark hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange/40 rounded'
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <div className='relative'>
                    <Lock
                      className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-soft'
                      aria-hidden='true'
                    />
                    <input
                      ref={passwordRef}
                      id={passwordId}
                      name='password'
                      type={showPassword ? "text" : "password"}
                      autoComplete='current-password'
                      required
                      maxLength={128}
                      value={password}
                      onChange={event => setPassword(event.target.value)}
                      onKeyUp={trackCapsLock}
                      onKeyDown={trackCapsLock}
                      onBlur={() => setCapsLock(false)}
                      aria-invalid={!!error}
                      aria-describedby={error ? errorId : undefined}
                      placeholder='Your password'
                      className='h-11 w-full rounded-lg border border-zinc-300 bg-white pl-10 pr-11 text-sm text-navy outline-none transition placeholder:text-soft focus:border-orange focus:ring-2 focus:ring-orange/30 aria-invalid:border-red-300'
                    />
                    <button
                      type='button'
                      onClick={() => setShowPassword(value => !value)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                      aria-controls={passwordId}
                      className='absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-2 text-soft transition hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange/40'
                    >
                      {showPassword ? (
                        <EyeOff
                          className='h-4 w-4'
                          aria-hidden='true'
                        />
                      ) : (
                        <Eye
                          className='h-4 w-4'
                          aria-hidden='true'
                        />
                      )}
                    </button>
                  </div>
                  {capsLock && (
                    <p className='text-xs font-medium text-amber-700'>Caps Lock is on.</p>
                  )}
                </div>

                <button
                  type='submit'
                  disabled={isLoading}
                  aria-busy={isLoading}
                  className='flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-linear-to-r from-orange-dark to-orange text-sm font-semibold text-white shadow-md shadow-orange/20 transition hover:brightness-105 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange/50 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70'
                >
                  {isLoading ? (
                    <>
                      <Loader2
                        className='h-4 w-4 animate-spin'
                        aria-hidden='true'
                      />
                      Signing in…
                    </>
                  ) : (
                    "Sign in"
                  )}
                </button>
              </form>
            </div>

            <div className='flex flex-wrap items-center justify-between gap-3 rounded-b-2xl border-t border-zinc-100 bg-zinc-50 px-6 py-4 text-xs text-muted sm:px-10'>
              <Link
                href='/'
                className='inline-flex items-center gap-1.5 font-medium hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange/40 rounded'
              >
                <ArrowLeft
                  className='h-3.5 w-3.5'
                  aria-hidden='true'
                />
                Back to Aloskill
              </Link>
              <Link
                href='/auth/signin'
                className='font-medium hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange/40 rounded'
              >
                Student or instructor sign in
              </Link>
            </div>
          </div>
        </motion.div>
      </main>
    </MotionConfig>
  );
}
