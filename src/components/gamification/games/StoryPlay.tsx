"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Star } from "lucide-react";
import { useState } from "react";
import {
  formatMeter,
  type Meters,
  type PublicStory,
  stepMeters,
  storyResult,
} from "@/lib/gamification/playAndWin";

const METER_KEYS: (keyof Meters)[] = ["money", "people", "mood"];
const METER_COLOR: Record<keyof Meters, string> = {
  money: "bg-green",
  people: "bg-blue",
  mood: "bg-orange",
};

/**
 * A 5-step story: each choice moves the three meters, a short delta flash
 * shows what changed, and the end screen shows the score and stars. The
 * server replays the same choices to decide the prize.
 */
export default function StoryPlay({
  story,
  onFinish,
  finishLabel,
}: {
  story: PublicStory;
  onFinish: (choices: Record<string, string>) => void;
  finishLabel: string;
}) {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [meters, setMeters] = useState<Meters>(story.start);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [delta, setDelta] = useState<Meters | null>(null);
  const done = index >= story.scenarios.length;
  const scenario = story.scenarios[index];

  const choose = (choiceId: string, effects: Meters) => {
    if (delta || !scenario) return;
    setChoices({ ...choices, [scenario.id]: choiceId });
    setMeters(stepMeters(meters, effects));
    setDelta(effects);
    setTimeout(
      () => {
        setDelta(null);
        setIndex(i => i + 1);
      },
      reduce ? 300 : 1100
    );
  };

  const result = storyResult(story, meters);

  return (
    <div>
      <div className='grid grid-cols-3 gap-2'>
        {METER_KEYS.map(key => (
          <div
            key={key}
            className='relative min-w-0 rounded-xl border border-navy-border bg-navy-deep/70 px-3 py-2'
          >
            <p className='truncate text-xs text-soft'>{story.meters[key].label}</p>
            <p
              className={`mt-0.5 truncate text-base font-bold ${key === "money" && meters.money < 0 ? "text-red" : "text-text"}`}
            >
              {formatMeter(meters[key], story.meters[key])}
            </p>
            {key === "mood" && (
              <div className='mt-1.5 h-1.5 overflow-hidden rounded-full bg-navy-border'>
                <div
                  className={`h-full rounded-full ${METER_COLOR[key]} transition-all duration-700`}
                  style={{ width: `${meters.mood}%` }}
                />
              </div>
            )}
            <AnimatePresence>
              {delta && delta[key] !== 0 && (
                <motion.span
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: -4 }}
                  exit={{ opacity: 0 }}
                  className={`absolute right-2 top-1.5 text-xs font-bold ${delta[key] > 0 ? "text-green" : "text-red"}`}
                >
                  {delta[key] > 0 ? "+" : ""}
                  {formatMeter(delta[key], {
                    ...story.meters[key],
                    suffix: key === "mood" ? "" : story.meters[key].suffix,
                  })}
                </motion.span>
              )}
            </AnimatePresence>
          </div>
        ))}
      </div>

      {!done && scenario && (
        <AnimatePresence mode='wait'>
          <motion.div
            key={scenario.id}
            initial={reduce ? false : { opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? undefined : { opacity: 0, x: -24 }}
            transition={{ duration: 0.25 }}
          >
            <p className='mt-5 text-xs font-semibold text-soft'>
              ধাপ {index + 1} / {story.scenarios.length}
            </p>
            <h3 className='mt-1 text-xl font-bold text-text sm:text-2xl'>{scenario.title}</h3>
            <p className='mt-1 text-soft'>{scenario.story}</p>
            <div className='mt-5 grid gap-3'>
              {scenario.choices.map((c, i) => (
                <button
                  key={c.id}
                  type='button'
                  disabled={Boolean(delta)}
                  onClick={() => choose(c.id, c.effects)}
                  className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3.5 text-left font-medium text-text transition focus:outline-none focus-visible:ring-2 focus-visible:ring-orange disabled:cursor-default ${
                    choices[scenario.id] === c.id
                      ? "border-orange bg-orange/15"
                      : "border-navy-border bg-navy-deep/60 hover:border-orange/60 hover:bg-navy-hover/40"
                  }`}
                >
                  <span className='flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-navy-border text-sm font-bold text-orange-light'>
                    {String.fromCharCode(65 + i)}
                  </span>
                  {c.label}
                </button>
              ))}
            </div>
          </motion.div>
        </AnimatePresence>
      )}

      {done && (
        <div className='mt-6 text-center'>
          <p className='text-sm text-soft'>খেলা শেষ! আপনার স্কোর</p>
          <p className='mt-1 text-4xl font-black text-text'>
            {result.score.toLocaleString("en-IN")}
          </p>
          <div
            className='mt-3 flex justify-center gap-1'
            role='img'
            aria-label={`${result.stars} / 3 স্টার`}
          >
            {[0, 1, 2].map(i => (
              <Star
                key={i}
                size={30}
                className={i < result.stars ? "fill-gold text-gold" : "text-navy-border"}
                aria-hidden
              />
            ))}
          </div>
          <p className='mt-2 text-sm text-soft'>
            {meters.money < 0
              ? "টাকা শেষ হয়ে গেছে, তবু পুরস্কার পাবেন!"
              : result.stars === 3
                ? "দারুণ! সবচেয়ে বড় পুরস্কারের সুযোগ খুলে গেছে।"
                : "ভালো খেলেছেন! আপনার পুরস্কার অপেক্ষা করছে।"}
          </p>
          <button
            type='button'
            onClick={() => onFinish(choices)}
            className='mt-5 inline-block rounded-full bg-orange px-8 py-3 font-semibold text-white shadow-lg shadow-orange/30 transition hover:bg-orange-dark'
          >
            {finishLabel}
          </button>
        </div>
      )}
    </div>
  );
}
