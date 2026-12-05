"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useEffect } from "react";
import type { PlayPrize } from "@/lib/gamification/playAndWin";

const COLORS = [
  "#da7c36",
  "#1a3158",
  "#fc9759",
  "#2a4a78",
  "#d15100",
  "#3d5a80",
  "#f0a35e",
  "#24406b",
];

/**
 * The lucky wheel. Idle, it sways gently; with `spinning` it turns; once
 * `landOn` names a prize it stops on that segment and calls onLanded.
 */
export default function WheelPlay({
  prizes,
  spinning = false,
  landOn,
  onLanded,
}: {
  prizes: PlayPrize[];
  spinning?: boolean;
  landOn?: string | null;
  onLanded?: () => void;
}) {
  const reduce = useReducedMotion();
  const n = Math.max(prizes.length, 1);
  const seg = 360 / n;
  const gradient = prizes
    .map((_, i) => `${COLORS[i % COLORS.length]} ${i * seg}deg ${(i + 1) * seg}deg`)
    .join(", ");
  const target = landOn ? prizes.findIndex(p => p.id === landOn) : -1;
  // The pointer is at the top: turn so the middle of the won segment ends there.
  const finalAngle = target >= 0 ? 360 * 6 - (target * seg + seg / 2) : 0;

  useEffect(() => {
    if (target < 0 || !onLanded) return;
    const t = setTimeout(onLanded, reduce ? 200 : 3600);
    return () => clearTimeout(t);
  }, [target, onLanded, reduce]);

  return (
    <div className='relative mx-auto aspect-square w-full max-w-[300px]'>
      <div
        className='absolute left-1/2 top-[-6px] z-10 h-0 w-0 -translate-x-1/2 border-x-[12px] border-t-[22px] border-x-transparent border-t-gold'
        aria-hidden
      />
      <motion.div
        className='relative h-full w-full rounded-full border-[6px] border-text shadow-2xl shadow-black/40'
        style={{ background: `conic-gradient(${gradient})` }}
        animate={
          reduce
            ? { rotate: target >= 0 ? finalAngle : 0 }
            : target >= 0
              ? { rotate: finalAngle }
              : spinning
                ? { rotate: [0, 360] }
                : { rotate: [-4, 4, -4] }
        }
        transition={
          target >= 0
            ? { duration: reduce ? 0 : 3.4, ease: [0.15, 0.6, 0.2, 1] }
            : spinning
              ? { duration: 0.8, repeat: Infinity, ease: "linear" }
              : { duration: 3, repeat: Infinity, ease: "easeInOut" }
        }
        role='img'
        aria-label={`পুরস্কারের চাকা: ${prizes.map(p => p.label).join(", ")}`}
      >
        {prizes.map((p, i) => (
          <span
            key={p.id}
            className='absolute left-1/2 top-1/2 origin-left text-[11px] font-bold text-white sm:text-xs'
            style={{
              transform: `rotate(${i * seg + seg / 2 - 90}deg) translateX(34%)`,
              width: "46%",
            }}
            aria-hidden
          >
            {p.label}
          </span>
        ))}
        <div className='absolute left-1/2 top-1/2 h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-text bg-navy' />
      </motion.div>
    </div>
  );
}
