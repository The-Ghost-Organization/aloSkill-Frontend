"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Gift, Sparkles, Star } from "lucide-react";
import { useSession } from "next-auth/react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import QuizPlay from "@/components/gamification/games/QuizPlay";
import StoryPlay from "@/components/gamification/games/StoryPlay";
import WheelPlay from "@/components/gamification/games/WheelPlay";
import {
  ClaimingPanel,
  ErrorPanel,
  GiftBadge,
  LockedPanel,
  NotEligiblePanel,
  PrimaryButton,
  PrizePanel,
} from "@/components/gamification/RewardParts";
import { apiClient } from "@/lib/api/client";
import {
  gameApi,
  type GameKind,
  type LiveGame,
  type MyPlay,
  pendingPlay,
  PLAY_SECTION_ID,
  type PlayPayload,
  type PlayResult,
  type PublicGame,
} from "@/lib/gamification/playAndWin";

type Stage =
  | { kind: "intro" }
  | { kind: "playing" }
  | { kind: "locked" }
  | { kind: "claiming" }
  | { kind: "spinning"; result: PlayResult }
  | { kind: "won"; result: PlayResult }
  | { kind: "not_eligible" }
  | { kind: "error"; message: string };

/** Per-game words around the game card. */
const COPY: Record<GameKind, { badge: string; start: string; finish: string; points: string[] }> = {
  quiz: {
    badge: "কুইজ খেলুন, জিতুন",
    start: "কুইজ শুরু করুন",
    finish: "পুরস্কার দেখুন",
    points: [
      "সহজ কয়েকটি প্রশ্ন, ১ মিনিটের কম সময়",
      "সবাই কিছু না কিছু জেতে",
      "বেশি সঠিক উত্তরে বড় পুরস্কার",
    ],
  },
  founder: {
    badge: "স্টার্টআপ গেম",
    start: "খেলা শুরু করুন",
    finish: "পুরস্কার দেখুন",
    points: [
      "৫টি বড় সিদ্ধান্ত, ১ মিনিটের মতো সময়",
      "ক্যাশ, কাস্টমার আর টিমের মনোবল চোখের সামনে বদলায়",
      "বেশি স্টার পেলে বড় পুরস্কার",
    ],
  },
  dokan: {
    badge: "ঈদ স্পেশাল",
    start: "দোকান খুলুন",
    finish: "পুরস্কার দেখুন",
    points: [
      "ঈদের আগের ৫ দিন, ৫টি সিদ্ধান্ত",
      "লাভ, অর্ডার আর কাস্টমারের খুশি চোখের সামনে বদলায়",
      "বেশি স্টার পেলে বড় পুরস্কার",
    ],
  },
  mela: {
    badge: "বৈশাখী স্পেশাল",
    start: "স্টল খুলুন",
    finish: "পুরস্কার দেখুন",
    points: [
      "সকাল থেকে সন্ধ্যা, ৫টি সিদ্ধান্ত",
      "বিক্রি, কাস্টমার আর সুনাম চোখের সামনে বদলায়",
      "বেশি স্টার পেলে বড় পুরস্কার",
    ],
  },
  wheel: {
    badge: "ভাগ্যের চাকা",
    start: "চাকা ঘোরান",
    finish: "চাকা ঘোরান",
    points: ["একবার ট্যাপ, কয়েক সেকেন্ডেই ফল", "প্রতিটি ঘোরানোতেই নিশ্চিত পুরস্কার"],
  },
};

const isStory = (g: GameKind) => g === "founder" || g === "dokan" || g === "mela";

/**
 * The homepage reward game. The server picks which game is live (admins
 * schedule them by occasion); this section plays it. A lead-generation
 * funnel: anyone can play, the prize is revealed after signing in (so every
 * winner is a verified account), each account plays once per round, and the
 * coupon expires soon so it gets used.
 */
export default function HomepageGameSection() {
  const { status } = useSession();
  const [game, setGame] = useState<LiveGame | null>(null);
  const [stage, setStage] = useState<Stage>({ kind: "intro" });
  const [playKey, setPlayKey] = useState(0);
  const checked = useRef(false);

  useEffect(() => {
    let active = true;
    void apiClient.get<PublicGame>(gameApi.active).then(r => {
      if (active && r.success && r.data?.enabled) setGame(r.data);
    });
    return () => {
      active = false;
    };
  }, []);

  const claim = useCallback(async (g: LiveGame, payload: PlayPayload) => {
    setStage({ kind: "claiming" });
    const [r] = await Promise.all([
      apiClient.post<PlayResult>(gameApi.play(g.game), payload),
      new Promise(resolve => setTimeout(resolve, g.game === "wheel" ? 0 : 1200)),
    ]);
    if (r.success && r.data) {
      pendingPlay.clear();
      setStage(
        g.game === "wheel" && !r.data.alreadyPlayed
          ? { kind: "spinning", result: r.data }
          : { kind: "won", result: r.data }
      );
      return;
    }
    // The moves are kept, so "try again" (or a later visit) can still claim.
    pendingPlay.set(g.game, g.round, payload);
    setStage({ kind: "error", message: r.message ?? "কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।" });
  }, []);

  // Signed in: show a prize already won, or claim moves saved before signing in.
  useEffect(() => {
    if (!game || status !== "authenticated" || checked.current) return;
    checked.current = true;
    void apiClient.get<MyPlay>(gameApi.me(game.game)).then(r => {
      if (!r.success || !r.data) return;
      if (r.data.result) {
        pendingPlay.clear();
        setStage({ kind: "won", result: r.data.result });
      } else if (r.data.reason === "not_first_purchase") {
        pendingPlay.clear();
        setStage({ kind: "not_eligible" });
      } else {
        const saved = pendingPlay.get(game.game, game.round);
        if (saved) {
          document
            .getElementById(PLAY_SECTION_ID)
            ?.scrollIntoView({ behavior: "smooth", block: "start" });
          void claim(game, saved);
        }
      }
    });
  }, [game, status, claim]);

  // Bring the section into view after returning from sign-in.
  useEffect(() => {
    if (!game || window.location.hash !== `#${PLAY_SECTION_ID}`) return;
    document.getElementById(PLAY_SECTION_ID)?.scrollIntoView({ block: "start" });
  }, [game]);

  if (!game) return null;
  const copy = COPY[game.game];

  const finish = (payload: PlayPayload) => {
    if (status === "authenticated") {
      void claim(game, payload);
    } else {
      pendingPlay.set(game.game, game.round, payload);
      setStage({ kind: "locked" });
    }
  };

  const retry = () => {
    const saved = pendingPlay.get(game.game, game.round);
    if (saved && status === "authenticated") {
      void claim(game, saved);
    } else {
      pendingPlay.clear();
      setPlayKey(k => k + 1);
      setStage({ kind: "intro" });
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
            <Fade key={stage.kind}>
              {stage.kind === "intro" && game.game !== "wheel" && (
                <div className='text-center'>
                  <GiftBadge />
                  <h3 className='mt-5 text-2xl font-bold text-text'>ডিসকাউন্ট জেতার জন্য তৈরি?</h3>
                  <p className='mt-2 text-soft'>খেলা শেষে আপনার জন্য একটা পুরস্কার অপেক্ষা করছে।</p>
                  <PrimaryButton onClick={() => setStage({ kind: "playing" })}>
                    {copy.start}
                  </PrimaryButton>
                </div>
              )}

              {stage.kind === "intro" && game.game === "wheel" && (
                <div className='text-center'>
                  <WheelPlay prizes={game.prizes} />
                  <PrimaryButton onClick={() => finish({})}>{copy.start}</PrimaryButton>
                </div>
              )}

              {stage.kind === "playing" && game.game === "quiz" && game.questions && (
                <QuizPlay
                  key={playKey}
                  questions={game.questions}
                  onFinish={answers => finish({ answers })}
                />
              )}

              {stage.kind === "playing" && isStory(game.game) && game.story && (
                <StoryPlay
                  key={playKey}
                  story={game.story}
                  finishLabel={copy.finish}
                  onFinish={choices => finish({ choices })}
                />
              )}

              {stage.kind === "locked" && (
                <LockedPanel
                  sectionId={PLAY_SECTION_ID}
                  note={
                    game.game === "wheel"
                      ? "চাকা ঘোরাতে সাইন ইন করুন বা ফ্রি অ্যাকাউন্ট খুলুন। পুরস্কারের কুপন আপনার অ্যাকাউন্টে থাকবে।"
                      : undefined
                  }
                />
              )}

              {stage.kind === "claiming" &&
                (game.game === "wheel" ? (
                  <ClaimingPanel>
                    <WheelPlay
                      prizes={game.prizes}
                      spinning
                    />
                  </ClaimingPanel>
                ) : (
                  <ClaimingPanel />
                ))}

              {stage.kind === "spinning" && (
                <div className='py-2 text-center'>
                  <WheelPlay
                    prizes={game.prizes}
                    landOn={stage.result.prizeId}
                    onLanded={() => setStage({ kind: "won", result: stage.result })}
                  />
                  <p className='mt-5 text-soft'>চাকা ঘুরছে…</p>
                </div>
              )}

              {stage.kind === "won" && <WonPanel result={stage.result} />}
              {stage.kind === "not_eligible" && <NotEligiblePanel />}
              {stage.kind === "error" && (
                <ErrorPanel
                  message={stage.message}
                  onRetry={retry}
                />
              )}
            </Fade>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

function Fade({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduce ? undefined : { opacity: 0, y: -16 }}
      transition={{ duration: 0.25 }}
      aria-live='polite'
    >
      {children}
    </motion.div>
  );
}

/** Prize, with the story result (stars and player type) when there is one. */
function WonPanel({ result }: { result: PlayResult }) {
  const s = result.summary;
  if (!s) {
    return result.total === 0 ? (
      <PrizePanel
        result={result}
        headline='চাকা থেমেছে… আপনি জিতেছেন'
      />
    ) : (
      <PrizePanel result={result} />
    );
  }
  return (
    <PrizePanel
      result={result}
      headline={
        <span className='inline-flex items-center gap-1'>
          {[0, 1, 2].map(i => (
            <Star
              key={i}
              size={18}
              className={i < result.correct ? "fill-gold text-gold" : "text-navy-border"}
              aria-hidden
            />
          ))}
          <span className='ml-1'>স্কোর {s.score.toLocaleString("en-IN")}</span>
        </span>
      }
    >
      <div className='mx-auto mt-4 max-w-sm rounded-2xl bg-navy-deep/60 px-4 py-3'>
        <p className='text-xs text-soft'>আপনি হলেন</p>
        <p className='text-xl font-bold text-orange-light'>{s.title}</p>
        <p className='mt-1 text-sm text-soft'>{s.blurb}</p>
      </div>
      <p className='mt-4 text-xs text-soft'>আপনার পুরস্কার</p>
    </PrizePanel>
  );
}

function Pitch({ game }: { game: LiveGame }) {
  const copy = COPY[game.game];
  const points =
    game.game === "quiz" && game.questions
      ? [`${game.questions.length}টি সহজ প্রশ্ন, ১ মিনিটের কম সময়`, ...copy.points.slice(1)]
      : copy.points;
  const ends = game.endsAt
    ? new Date(game.endsAt).toLocaleDateString("bn-BD", { day: "numeric", month: "long" })
    : null;
  return (
    <div>
      <span className='inline-flex items-center gap-2 rounded-full bg-orange/15 px-4 py-1.5 text-sm font-semibold text-orange-light'>
        <Sparkles
          size={14}
          aria-hidden
        />{" "}
        {copy.badge}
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
          <p className='mb-3 text-xs font-semibold text-soft'>যে পুরস্কারগুলো জিততে পারেন</p>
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
                  <span className='text-xs text-soft'>
                    · {game.game === "quiz" ? `${p.minCorrect}+ সঠিক` : `${p.minCorrect}★`}
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>
      )}
      <p className='mt-6 text-xs text-soft'>
        একটি অ্যাকাউন্টে একবার খেলা যাবে। পুরস্কার {game.validHours} ঘণ্টা পর্যন্ত চলবে
        {game.firstPurchaseOnly ? ", শুধু প্রথম কেনাকাটায়" : ""}, অন্য কুপনের সাথে মিলবে না।
        {ends ? ` অফার চলবে ${ends} পর্যন্ত।` : ""}
      </p>
    </div>
  );
}
