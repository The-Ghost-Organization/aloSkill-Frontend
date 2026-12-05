"use client";

import { Gift } from "lucide-react";
import { useState } from "react";
import type { PlayQuestion } from "@/lib/gamification/playAndWin";

/** One question at a time; calls onFinish with every answer once the last one is picked. */
export default function QuizPlay({
  questions,
  onFinish,
}: {
  questions: PlayQuestion[];
  onFinish: (answers: Record<string, number>) => void;
}) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const q = questions[index];
  if (!q) return null;
  const progress = ((index + 1) / questions.length) * 100;

  const pick = (option: number) => {
    const next = { ...answers, [q.id]: option };
    setAnswers(next);
    if (index + 1 < questions.length) setIndex(index + 1);
    else onFinish(next);
  };

  return (
    <div>
      <div className='mb-2 flex items-center justify-between text-xs font-semibold text-soft'>
        <span>
          প্রশ্ন {index + 1} / {questions.length}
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
        aria-valuemax={questions.length}
        aria-valuenow={index + 1}
        aria-label='কুইজের অগ্রগতি'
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
            key={`${q.id}-${option}`}
            type='button'
            onClick={() => pick(i)}
            className='flex w-full items-center gap-3 rounded-xl border border-navy-border bg-navy-deep/60 px-4 py-3.5 text-left font-medium text-text transition hover:border-orange/60 hover:bg-navy-hover/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange'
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
