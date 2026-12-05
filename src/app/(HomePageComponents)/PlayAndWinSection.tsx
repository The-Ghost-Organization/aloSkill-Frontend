"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Clock, Copy, Gift, Loader2, Lock, Sparkles, Trophy } from "lucide-react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { apiClient } from "@/lib/api/client";
import { couponStorage } from "@/lib/coupon/couponStorage";
import {
  type MyPlay,
  pendingAnswers,
  PLAY_SECTION_ID,
  type PlayResult,
  type PublicGame,
  SCOPE_HREF,
  timeLeft,
} from "@/lib/gamification/playAndWin";

type LiveGame = Extract<PublicGame, { enabled: true }>;
type Stage =
  | { kind: "intro" }
  | { kind: "question"; index: number }
  | { kind: "locked" }
  | { kind: "claiming" }
  | { kind: "won"; result: PlayResult }
  | { kind: "not_eligible" }
  | { kind: "error"; message: string };

const CALLBACK = `/#${PLAY_SECTION_ID}`;

/**
 * Homepage "Play & win": a short quiz that ends with a discount coupon.
 * Built as a lead-generation funnel: anyone can play, the prize is revealed
 * after signing in (so every winner is a verified account), each account
 * plays once per round, and the coupon expires soon so it gets used.
 */
export default function PlayAndWinSection() {
  const { status } = useSession();
  const [game, setGame] = useState<LiveGame | null>(null);
  const [stage, setStage] = useState<Stage>({ kind: "intro" });
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const claimStarted = useRef(false);

  useEffect(() => {
    let active = true;
    void apiClient.get<PublicGame>("/gamification/play").then(r => {
      if (active && r.success && r.data?.enabled) setGame(r.data);
    });
    return () => {
      active = false;
    };
  }, []);

  const claim = useCallback(async (round: number, picked: Record<string, number>) => {
    setStage({ kind: "claiming" });
    const [r] = await Promise.all([
      apiClient.post<PlayResult>("/gamification/play", { answers: picked }),
      new Promise(resolve => setTimeout(resolve, 1200)), // let the gift box shake before the reveal
    ]);
    if (r.success && r.data) {
      pendingAnswers.clear();
      setStage({ kind: "won", result: r.data });
      return;
    }
    const message = r.message ?? "Something went wrong. Please try again.";
    if (/first-time buyers/i.test(message)) {
      pendingAnswers.clear();
      setStage({ kind: "not_eligible" });
    } else if (/changed since you opened/i.test(message)) {
      pendingAnswers.clear();
      setAnswers({});
      setStage({ kind: "error", message });
    } else {
      // Keep the answers so a retry (or a later visit) can still claim.
      pendingAnswers.set(round, picked);
      setStage({ kind: "error", message });
    }
  }, []);

  // Signed-in visitors: show a prize already won, or claim answers saved before signing in.
  useEffect(() => {
    if (!game || status !== "authenticated" || claimStarted.current) return;
    claimStarted.current = true;
    void apiClient.get<MyPlay>("/gamification/play/me").then(r => {
      if (!r.success || !r.data) return;
      if (r.data.result) {
        pendingAnswers.clear();
        setStage({ kind: "won", result: r.data.result });
      } else if (r.data.reason === "not_first_purchase") {
        pendingAnswers.clear();
        setStage({ kind: "not_eligible" });
      } else {
        const saved = pendingAnswers.get(game.round);
        if (saved) {
          document
            .getElementById(PLAY_SECTION_ID)
            ?.scrollIntoView({ behavior: "smooth", block: "start" });
          void claim(game.round, saved);
        }
      }
    });
  }, [game, status, claim]);

  // Bring the section into view after returning from sign-in.
  useEffect(() => {
    if (!game || typeof window === "undefined" || window.location.hash !== `#${PLAY_SECTION_ID}`)
      return;
    document.getElementById(PLAY_SECTION_ID)?.scrollIntoView({ block: "start" });
  }, [game]);

  if (!game) return null;

  const answer = (questionId: string, option: number, index: number) => {
    const next = { ...answers, [questionId]: option };
    setAnswers(next);
    if (index + 1 < game.questions.length) {
      setStage({ kind: "question", index: index + 1 });
      return;
    }
    if (status === "authenticated") {
      void claim(game.round, next);
    } else {
      pendingAnswers.set(game.round, next);
      setStage({ kind: "locked" });
    }
  };

  return (
    <section
      id={PLAY_SECTION_ID}
      aria-labelledby={`${PLAY_SECTION_ID}-title`}
      className='relative scroll-mt-24 overflow-clip bg-linear-to-br from-navy-deep via-navy to-navy-deep py-16 md:py-24'
    >
      <div
        aria-hidden
        className='pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-orange/20 blur-3xl'
      />
      <div
        aria-hidden
        className='pointer-events-none absolute -bottom-32 -left-20 h-72 w-72 rounded-full bg-purple/10 blur-3xl'
      />
      <div className='relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12 lg:px-8'>
        <Pitch game={game} />
        <div className='rounded-3xl border border-navy-border bg-navy/80 p-6 shadow-2xl shadow-black/30 backdrop-blur sm:p-8'>
          <AnimatePresence mode='wait'>
            <StageView
              key={stage.kind === "question" ? `q${stage.index}` : stage.kind}
              game={game}
              stage={stage}
              answers={answers}
              onStart={() => {
                setAnswers({});
                setStage({ kind: "question", index: 0 });
              }}
              onAnswer={answer}
              onRetry={() => {
                const saved = pendingAnswers.get(game.round);
                if (saved && status === "authenticated") void claim(game.round, saved);
                else setStage({ kind: "intro" });
              }}
            />
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

function Pitch({ game }: { game: LiveGame }) {
  const points = [
    `${game.questions.length} quick question${game.questions.length === 1 ? "" : "s"}, under a minute`,
    "Every player wins a prize",
    "More right answers unlock bigger prizes",
  ];
  return (
    <div>
      <span className='inline-flex items-center gap-2 rounded-full bg-orange/15 px-4 py-1.5 text-sm font-semibold uppercase tracking-wide text-orange-light'>
        <Sparkles
          size={14}
          aria-hidden
        />{" "}
        Play &amp; win
      </span>
      <h2
        id={`${PLAY_SECTION_ID}-title`}
        className='mt-5 text-3xl font-black leading-tight text-text sm:text-4xl xl:text-5xl'
      >
        {game.title}
      </h2>
      <p className='mt-4 text-lg leading-relaxed text-soft'>{game.subtitle}</p>
      <ul className='mt-6 space-y-3'>
        {points.map(p => (
          <li
            key={p}
            className='flex items-center gap-3 text-text'
          >
            <span className='flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-green/15 text-green'>
              <Check
                size={14}
                aria-hidden
              />
            </span>
            {p}
          </li>
        ))}
      </ul>
      {game.prizes.length > 0 && (
        <div className='mt-8'>
          <p className='mb-3 text-xs font-semibold uppercase tracking-widest text-soft'>
            Prizes you can win
          </p>
          <div className='flex flex-wrap gap-2'>
            {game.prizes.map(p => (
              <span
                key={p.id}
                title={p.description}
                className='inline-flex items-center gap-1.5 rounded-full border border-navy-border bg-navy px-3 py-1.5 text-sm text-text'
              >
                <Gift
                  size={14}
                  className='text-orange'
                  aria-hidden
                />
                {p.label}
                {p.minCorrect > 0 && (
                  <span className='text-xs text-soft'>· {p.minCorrect}+ correct</span>
                )}
              </span>
            ))}
          </div>
        </div>
      )}
      <p className='mt-6 text-xs text-muted'>
        One play per account. Prizes are valid for {game.validHours} hours
        {game.firstPurchaseOnly ? " on your first purchase" : ""} and can&apos;t be combined with
        other coupons.
      </p>
    </div>
  );
}

type StageProps = {
  game: LiveGame;
  stage: Stage;
  answers: Record<string, number>;
  onStart: () => void;
  onAnswer: (questionId: string, option: number, index: number) => void;
  onRetry: () => void;
};

function StageView({ game, stage, answers, onStart, onAnswer, onRetry }: StageProps) {
  const reduce = useReducedMotion();
  const motionProps = reduce
    ? {}
    : {
        initial: { opacity: 0, y: 16 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 0, y: -16 },
        transition: { duration: 0.25 },
      };

  return (
    <motion.div
      {...motionProps}
      aria-live='polite'
    >
      {stage.kind === "intro" && (
        <div className='text-center'>
          <GiftBadge />
          <h3 className='mt-5 text-2xl font-bold text-text'>Ready to unlock your discount?</h3>
          <p className='mt-2 text-soft'>
            Answer a few easy questions. Your prize is waiting at the end.
          </p>
          <PrimaryButton onClick={onStart}>Start the quiz</PrimaryButton>
        </div>
      )}

      {stage.kind === "question" && (
        <Question
          game={game}
          index={stage.index}
          selected={answers[game.questions[stage.index]?.id ?? ""]}
          onAnswer={onAnswer}
        />
      )}

      {stage.kind === "locked" && (
        <div className='text-center'>
          <div className='mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-orange/15 text-orange'>
            <Lock
              size={28}
              aria-hidden
            />
          </div>
          <h3 className='mt-5 text-2xl font-bold text-text'>Your prize is ready!</h3>
          <p className='mt-2 text-soft'>
            Sign in or create a free account to unlock it. We&apos;ll keep your answers, and your
            coupon is saved to your account.
          </p>
          <div className='mx-auto mt-6 flex max-w-xs flex-col gap-3'>
            <Link
              href={`/auth/signup?callbackUrl=${encodeURIComponent(CALLBACK)}`}
              className='rounded-full bg-orange px-6 py-3 font-semibold text-white shadow-lg shadow-orange/30 transition hover:bg-orange-dark'
            >
              Create free account
            </Link>
            <Link
              href={`/auth/signin?callbackUrl=${encodeURIComponent(CALLBACK)}`}
              className='rounded-full border border-navy-border px-6 py-3 font-semibold text-text transition hover:border-orange'
            >
              I have an account
            </Link>
          </div>
          <p className='mt-4 text-xs text-muted'>
            New accounts confirm their email first, then sign in to see the prize.
          </p>
        </div>
      )}

      {stage.kind === "claiming" && (
        <div className='py-6 text-center'>
          <GiftBadge shake />
          <p className='mt-5 flex items-center justify-center gap-2 text-soft'>
            <Loader2
              size={16}
              className='animate-spin'
              aria-hidden
            />{" "}
            Unwrapping your prize…
          </p>
        </div>
      )}

      {stage.kind === "won" && <Prize result={stage.result} />}

      {stage.kind === "not_eligible" && (
        <div className='text-center'>
          <div className='mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-green/15 text-green'>
            <Trophy
              size={28}
              aria-hidden
            />
          </div>
          <h3 className='mt-5 text-2xl font-bold text-text'>Thanks for learning with us!</h3>
          <p className='mt-2 text-soft'>
            This game is for first-time buyers. You can still earn points on every lesson and trade
            them for a coupon.
          </p>
          <Link
            href='/dashboard'
            className='mt-6 inline-block rounded-full bg-orange px-6 py-3 font-semibold text-white transition hover:bg-orange-dark'
          >
            See my points
          </Link>
        </div>
      )}

      {stage.kind === "error" && (
        <div className='text-center'>
          <h3 className='text-xl font-bold text-text'>We couldn&apos;t unlock your prize</h3>
          <p className='mt-2 text-soft'>{stage.message}</p>
          <PrimaryButton onClick={onRetry}>Try again</PrimaryButton>
        </div>
      )}
    </motion.div>
  );
}

function Question({
  game,
  index,
  selected,
  onAnswer,
}: {
  game: LiveGame;
  index: number;
  selected: number | undefined;
  onAnswer: StageProps["onAnswer"];
}) {
  const q = game.questions[index];
  if (!q) return null;
  const progress = ((index + 1) / game.questions.length) * 100;
  return (
    <div>
      <div className='mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-widest text-soft'>
        <span>
          Question {index + 1} of {game.questions.length}
        </span>
        <Gift
          size={16}
          className='text-orange'
          aria-hidden
        />
      </div>
      <div
        className='h-1.5 overflow-hidden rounded-full bg-navy-border'
        role='progressbar'
        aria-valuemin={0}
        aria-valuemax={game.questions.length}
        aria-valuenow={index + 1}
        aria-label='Quiz progress'
      >
        <div
          className='h-full rounded-full bg-linear-to-r from-orange to-orange-light transition-all duration-500'
          style={{ width: `${progress}%` }}
        />
      </div>
      <h3 className='mt-6 text-xl font-bold text-text sm:text-2xl'>{q.prompt}</h3>
      <div className='mt-6 grid gap-3'>
        {q.options.map((option, i) => (
          <button
            key={option}
            type='button'
            onClick={() => onAnswer(q.id, i, index)}
            className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3.5 text-left font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-orange ${
              selected === i
                ? "border-orange bg-orange/15 text-text"
                : "border-navy-border bg-navy-deep/60 text-text hover:border-orange/60 hover:bg-navy-hover/40"
            }`}
          >
            <span className='flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-navy-border text-sm font-bold text-orange-light'>
              {String.fromCharCode(65 + i)}
            </span>
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}

function Prize({ result }: { result: PlayResult }) {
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
      <p className='mt-5 text-sm font-semibold uppercase tracking-widest text-green'>
        You got {result.correct} of {result.total} right
      </p>
      <h3 className='mt-2 text-3xl font-black text-text'>{result.prize}</h3>
      {coupon && <p className='mt-1 text-soft'>{coupon.description}</p>}

      {coupon && (
        <div className='mx-auto mt-6 max-w-sm rounded-2xl border-2 border-dashed border-orange/60 bg-navy-deep/70 p-4'>
          <p className='text-xs uppercase tracking-widest text-soft'>Your coupon code</p>
          <div className='mt-2 flex items-center justify-center gap-3'>
            <code className='font-mono text-2xl font-bold tracking-wider text-orange-light'>
              {coupon.code}
            </code>
            <button
              type='button'
              onClick={() => void copy()}
              className='rounded-lg border border-navy-border p-2 text-soft transition hover:border-orange hover:text-text'
              aria-label={copied ? "Code copied" : "Copy code"}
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
          {usable && (
            <p className='mt-3 flex items-center justify-center gap-1.5 text-sm font-semibold text-gold'>
              <Clock
                size={14}
                aria-hidden
              />{" "}
              Expires in {left}
            </p>
          )}
          {!usable && (
            <p className='mt-3 text-sm text-soft'>
              {coupon.status === "used"
                ? "You've used this coupon. Enjoy your learning!"
                : "This coupon has expired."}
            </p>
          )}
        </div>
      )}

      {coupon && usable && (
        <>
          <Link
            href={SCOPE_HREF[coupon.scope]}
            onClick={() => couponStorage.set(coupon.code)}
            className='mt-6 inline-block rounded-full bg-orange px-8 py-3 font-semibold text-white shadow-lg shadow-orange/30 transition hover:bg-orange-dark'
          >
            Use it now
          </Link>
          <p className='mt-3 text-xs text-muted'>
            We&apos;ll apply it in your cart.
            {coupon.firstPurchaseOnly ? " Valid on your first purchase only." : ""}
          </p>
        </>
      )}
    </div>
  );
}

function GiftBadge({ shake = false, open = false }: { shake?: boolean; open?: boolean }) {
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

function PrimaryButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type='button'
      onClick={onClick}
      className='mt-6 rounded-full bg-orange px-8 py-3 font-semibold text-white shadow-lg shadow-orange/30 transition hover:bg-orange-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-light'
    >
      {children}
    </button>
  );
}
