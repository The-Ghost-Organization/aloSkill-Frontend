"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Check, Clock, Copy, Gift, Loader2, Lock, Trophy } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import { couponStorage } from "@/lib/coupon/couponStorage";
import { type PlayResult, SCOPE_HREF, timeLeft } from "@/lib/gamification/playAndWin";

/**
 * Shared panels for the homepage reward games: sign in to unlock, unwrapping,
 * the prize with its coupon code and countdown, not eligible, and errors.
 * Player text is simple Bangla. Styled for the navy game card.
 */

const primary =
  "inline-block rounded-full bg-orange px-8 py-3 font-semibold text-white shadow-lg shadow-orange/30 transition hover:bg-orange-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-light";

export function LockedPanel({ sectionId, note }: { sectionId: string; note?: string }) {
  const callback = encodeURIComponent(`/#${sectionId}`);
  return (
    <div className='text-center'>
      <div className='mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-orange/15 text-orange'>
        <Lock
          size={28}
          aria-hidden
        />
      </div>
      <h3 className='mt-5 text-2xl font-bold text-text'>আপনার পুরস্কার তৈরি!</h3>
      <p className='mt-2 text-soft'>
        {note ??
          "পুরস্কার দেখতে সাইন ইন করুন বা ফ্রি অ্যাকাউন্ট খুলুন। আপনার খেলা সেভ করা আছে, আর কুপন আপনার অ্যাকাউন্টে থাকবে।"}
      </p>
      <div className='mx-auto mt-6 flex max-w-xs flex-col gap-3'>
        <Link
          href={`/auth/signup?callbackUrl=${callback}`}
          className='rounded-full bg-orange px-6 py-3 font-semibold text-white shadow-lg shadow-orange/30 transition hover:bg-orange-dark'
        >
          ফ্রি অ্যাকাউন্ট খুলুন
        </Link>
        <Link
          href={`/auth/signin?callbackUrl=${callback}`}
          className='rounded-full border border-navy-border px-6 py-3 font-semibold text-text transition hover:border-orange'
        >
          আমার অ্যাকাউন্ট আছে
        </Link>
      </div>
      <p className='mt-4 text-xs text-soft'>
        নতুন অ্যাকাউন্টে আগে ইমেইল ভেরিফাই করতে হবে, তারপর সাইন ইন করলেই পুরস্কার দেখবেন।
      </p>
    </div>
  );
}

export function ClaimingPanel({ children }: { children?: ReactNode }) {
  return (
    <div className='py-6 text-center'>
      {children ?? <GiftBadge shake />}
      <p className='mt-5 flex items-center justify-center gap-2 text-soft'>
        <Loader2
          size={16}
          className='animate-spin'
          aria-hidden
        />{" "}
        আপনার পুরস্কার খোলা হচ্ছে…
      </p>
    </div>
  );
}

export function NotEligiblePanel() {
  return (
    <div className='text-center'>
      <div className='mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-green/15 text-green'>
        <Trophy
          size={28}
          aria-hidden
        />
      </div>
      <h3 className='mt-5 text-2xl font-bold text-text'>আমাদের সাথে থাকার জন্য ধন্যবাদ!</h3>
      <p className='mt-2 text-soft'>
        এই খেলাটি শুধু নতুন ক্রেতাদের জন্য। তবে প্রতিটি লেসন শেষ করে পয়েন্ট জমিয়ে আপনিও কুপন নিতে
        পারেন।
      </p>
      <Link
        href='/dashboard'
        className={`mt-6 ${primary}`}
      >
        আমার পয়েন্ট দেখুন
      </Link>
    </div>
  );
}

export function ErrorPanel({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className='text-center'>
      <h3 className='text-xl font-bold text-text'>পুরস্কারটি খোলা গেল না</h3>
      <p className='mt-2 text-soft'>{message}</p>
      <PrimaryButton onClick={onRetry}>আবার চেষ্টা করুন</PrimaryButton>
    </div>
  );
}

/** The won prize. `headline` replaces the score line (stories show stars and type). */
export function PrizePanel({
  result,
  headline,
  children,
}: {
  result: PlayResult;
  headline?: ReactNode;
  children?: ReactNode;
}) {
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);
  const coupon = result.coupon;
  const active = coupon?.status === "active";

  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);

  const left = coupon ? timeLeft(coupon.endsAt, now) : null;
  const usable = active && left !== null;

  const copy = async () => {
    if (!coupon) return;
    try {
      await navigator.clipboard.writeText(coupon.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the code is still visible to copy by hand */
    }
  };

  return (
    <div className='text-center'>
      <GiftBadge open />
      <div className='mt-5 text-sm font-semibold text-green'>
        {headline ?? `${result.total}টির মধ্যে ${result.correct}টি সঠিক`}
      </div>
      {children}
      <h3 className='mt-2 text-3xl font-black text-text'>{result.prize}</h3>
      {coupon && <p className='mt-1 text-soft'>{coupon.description}</p>}

      {coupon && (
        <div className='mx-auto mt-6 max-w-sm rounded-2xl border-2 border-dashed border-orange/60 bg-navy-deep/70 p-4'>
          <p className='text-xs text-soft'>আপনার কুপন কোড</p>
          <div className='mt-2 flex items-center justify-center gap-3'>
            <code className='font-mono text-2xl font-bold tracking-wider text-orange-light'>
              {coupon.code}
            </code>
            <button
              type='button'
              onClick={() => void copy()}
              className='rounded-lg border border-navy-border p-2 text-soft transition hover:border-orange hover:text-text'
              aria-label={copied ? "কোড কপি হয়েছে" : "কোড কপি করুন"}
            >
              {copied ? (
                <Check
                  size={16}
                  aria-hidden
                />
              ) : (
                <Copy
                  size={16}
                  aria-hidden
                />
              )}
            </button>
          </div>
          {usable ? (
            <p className='mt-3 flex items-center justify-center gap-1.5 text-sm font-semibold text-gold'>
              <Clock
                size={14}
                aria-hidden
              />{" "}
              মেয়াদ শেষ হবে {left} পর
            </p>
          ) : (
            <p className='mt-3 text-sm text-soft'>
              {coupon.status === "used"
                ? "কুপনটি ব্যবহার করা হয়েছে। শেখা উপভোগ করুন!"
                : "কুপনের মেয়াদ শেষ হয়ে গেছে।"}
            </p>
          )}
        </div>
      )}

      {coupon && usable && (
        <>
          <Link
            href={SCOPE_HREF[coupon.scope]}
            onClick={() => couponStorage.set(coupon.code)}
            className={`mt-6 ${primary}`}
          >
            এখনই ব্যবহার করুন
          </Link>
          <p className='mt-3 text-xs text-soft'>
            কুপনটি আপনার কার্টে নিজে থেকেই বসে যাবে।
            {coupon.firstPurchaseOnly ? " শুধু প্রথম কেনাকাটায় চলবে।" : ""}
          </p>
        </>
      )}
    </div>
  );
}

export function GiftBadge({ shake = false, open = false }: { shake?: boolean; open?: boolean }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className='mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-linear-to-br from-orange to-orange-dark text-white shadow-xl shadow-orange/30'
      animate={
        reduce
          ? undefined
          : shake
            ? { rotate: [0, -10, 10, -10, 10, 0], scale: [1, 1.05, 1.05, 1.05, 1.05, 1] }
            : open
              ? { scale: [0.6, 1.15, 1] }
              : { y: [0, -6, 0] }
      }
      transition={
        shake
          ? { duration: 0.6, repeat: Infinity, repeatDelay: 0.1 }
          : open
            ? { duration: 0.5 }
            : { duration: 2.4, repeat: Infinity, ease: "easeInOut" }
      }
      aria-hidden
    >
      {open ? <Trophy size={36} /> : <Gift size={36} />}
    </motion.div>
  );
}

export function PrimaryButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type='button'
      onClick={onClick}
      className={`mt-6 ${primary}`}
    >
      {children}
    </button>
  );
}
