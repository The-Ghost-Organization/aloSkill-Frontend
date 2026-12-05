"use client";

import { Award } from "lucide-react";
import { useEffect, useState } from "react";
import { apiClient } from "@/lib/api/client";
import { type InstructorTier, TIER_LABEL } from "@/lib/gamification/types";

const STYLE: Record<Exclude<InstructorTier, "NONE">, string> = {
  GOLD: "border-amber-300 bg-amber-50 text-amber-800",
  PLATINUM: "border-sky-300 bg-sky-50 text-sky-800",
  PREMIUM: "border-orange-300 bg-orange-50 text-orange-800",
};

/** Shows an instructor's Gold, Platinum or Premium badge; renders nothing otherwise. */
export default function InstructorTierBadge({ instructorId }: { instructorId: string }) {
  const [tier, setTier] = useState<InstructorTier>("NONE");
  useEffect(() => {
    let active = true;
    void apiClient
      .get<{ tier: InstructorTier }>(`/gamification/instructors/${instructorId}`)
      .then(r => {
        if (active && r.success && r.data) setTier(r.data.tier);
      });
    return () => {
      active = false;
    };
  }, [instructorId]);
  if (tier === "NONE") return null;
  return (
    <span
      className={`mb-2 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${STYLE[tier]}`}
    >
      <Award
        className='h-3.5 w-3.5'
        aria-hidden='true'
      />
      {TIER_LABEL[tier]} instructor
    </span>
  );
}
