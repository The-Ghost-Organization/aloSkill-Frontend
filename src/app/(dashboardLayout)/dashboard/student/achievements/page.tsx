"use client";

import { Flame, Lock, Medal, Star, Trophy } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiClient } from "@/lib/api/client";
import {
  type LeaderboardEntry,
  type LeaderboardPeriod,
  type MyGamification,
  REASON_LABEL,
} from "@/lib/gamification/types";
import RewardsPanel from "./RewardsPanel";

const PERIODS: { id: LeaderboardPeriod; label: string }[] = [
  { id: "week", label: "This week" },
  { id: "month", label: "30 days" },
  { id: "all", label: "All time" },
];

const n = (v: number) => v.toLocaleString("en-US");
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

function Stat({ icon, label, value, hint }: { icon: React.ReactNode; label: string; value: string; hint?: string }) {
  return (
    <div className='rounded-xl border border-gray-100 bg-white p-4'>
      <div className='mb-2 flex items-center gap-2 text-sm text-gray-500'>
        {icon}
        {label}
      </div>
      <div className='text-2xl font-bold tabular-nums text-gray-900'>{value}</div>
      {hint && <div className='mt-0.5 text-xs text-gray-500'>{hint}</div>}
    </div>
  );
}

export default function StudentAchievementsPage() {
  const [me, setMe] = useState<MyGamification | null>(null);
  const [period, setPeriod] = useState<LeaderboardPeriod>("week");
  const [board, setBoard] = useState<{ entries: LeaderboardEntry[]; me: { userId: string; points: number; rank: number | null } } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadMe = useCallback(async () => {
    const r = await apiClient.get<MyGamification>("/gamification/me");
    if (r.success && r.data) setMe(r.data);
    else setError(r.message ?? "Could not load your progress.");
  }, []);
  useEffect(() => {
    void loadMe();
  }, [loadMe]);

  const loadBoard = useCallback(async () => {
    setBoard(null);
    const r = await apiClient.get<NonNullable<typeof board>>(`/gamification/leaderboard?period=${period}`);
    if (r.success && r.data) setBoard(r.data);
  }, [period]);
  useEffect(() => {
    void loadBoard();
  }, [loadBoard]);

  const earned = me?.achievements.filter(a => a.earnedAt).length ?? 0;

  return (
    <div className='w-full space-y-6'>
      <div>
        <h1 className='text-xl font-bold text-gray-900'>Achievements</h1>
        {me && (
          <p className='text-sm text-gray-500'>
            Earn {me.pointsPerAction.lesson} points per lesson, {me.pointsPerAction.quiz} per quiz passed,{" "}
            {me.pointsPerAction.course} per course finished and {me.pointsPerAction.review} per review.
          </p>
        )}
      </div>
      {error && <p className='rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700'>{error}</p>}
      {me && !me.enabled && (
        <p className='rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800'>Points are paused right now. Your progress is kept.</p>
      )}
      {!me && !error && <p className='text-sm text-gray-500'>Loading…</p>}

      {me && (
        <>
          <div className='grid grid-cols-2 gap-4 lg:grid-cols-4'>
            <Stat
              icon={<Star className='h-4 w-4 text-orange-500' />}
              label='Points earned'
              value={n(me.totalPoints)}
              hint={`${n(me.balance)} to spend${me.allTimeRank ? ` · rank #${n(me.allTimeRank)}` : ""}`}
            />
            <Stat
              icon={<Medal className='h-4 w-4 text-orange-500' />}
              label='This week'
              value={n(me.weekPoints)}
              hint={me.weekRank ? `Rank #${n(me.weekRank)} this week` : "Finish a lesson to get ranked"}
            />
            <Stat
              icon={<Flame className='h-4 w-4 text-orange-500' />}
              label='Day streak'
              value={String(me.streak.current)}
              hint={`Best: ${me.streak.best} ${me.streak.best === 1 ? "day" : "days"}`}
            />
            <Stat
              icon={<Trophy className='h-4 w-4 text-orange-500' />}
              label='Achievements'
              value={`${earned} / ${me.achievements.length}`}
            />
          </div>

          <RewardsPanel me={me} onChange={() => void loadMe()} />

          <section>
            <h2 className='mb-3 font-semibold text-gray-900'>Badges</h2>
            <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3'>
              {me.achievements.map(a => (
                <div
                  key={a.code}
                  className={`flex items-start gap-3 rounded-xl border p-4 ${a.earnedAt ? "border-orange-200 bg-orange-50/60" : "border-gray-100 bg-white"}`}
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${a.earnedAt ? "bg-orange-500 text-white" : "bg-gray-100 text-gray-400"}`}
                  >
                    {a.earnedAt ? <Trophy className='h-5 w-5' /> : <Lock className='h-4 w-4' />}
                  </div>
                  <div>
                    <div className='font-semibold text-gray-900'>{a.title}</div>
                    <div className='text-sm text-gray-600'>{a.description}</div>
                    <div className='mt-1 text-xs text-gray-500'>{a.earnedAt ? `Earned ${day(a.earnedAt)}` : "Not earned yet"}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      <div className='grid grid-cols-1 gap-6 xl:grid-cols-2'>
        <section className='rounded-xl border border-gray-100 bg-white p-4'>
          <div className='mb-3 flex flex-wrap items-center justify-between gap-2'>
            <h2 className='font-semibold text-gray-900'>Leaderboard</h2>
            <div className='flex rounded-lg bg-gray-100 p-0.5' role='tablist' aria-label='Leaderboard period'>
              {PERIODS.map(p => (
                <button
                  key={p.id}
                  type='button'
                  role='tab'
                  aria-selected={period === p.id}
                  onClick={() => setPeriod(p.id)}
                  className={`rounded-md px-3 py-1 text-xs font-semibold ${period === p.id ? "bg-white text-gray-900 shadow-sm" : "text-gray-500"}`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          {!board && <p className='text-sm text-gray-500'>Loading…</p>}
          {board?.entries.length === 0 && <p className='text-sm text-gray-500'>Nobody has earned points in this period yet.</p>}
          {board && board.entries.length > 0 && (
            <ol className='divide-y divide-gray-100'>
              {board.entries.map(e => {
                const mine = e.userId === board.me.userId;
                return (
                  <li key={e.userId} className={`flex items-center gap-3 py-2 ${mine ? "font-semibold" : ""}`}>
                    <span className='w-8 text-right font-mono text-sm text-gray-500'>#{e.rank}</span>
                    <span className='flex-1 truncate text-sm text-gray-900'>
                      {e.name}
                      {mine && <span className='ml-1 text-xs font-normal text-orange-600'>(you)</span>}
                    </span>
                    <span className='text-sm tabular-nums text-gray-700'>{n(e.points)}</span>
                  </li>
                );
              })}
            </ol>
          )}
          {board && board.me.rank && !board.entries.some(e => e.userId === board.me.userId) && (
            <p className='mt-3 border-t border-gray-100 pt-3 text-sm text-gray-600'>
              You are #{n(board.me.rank)} with {n(board.me.points)} points.
            </p>
          )}
        </section>

        {me && (
          <section className='rounded-xl border border-gray-100 bg-white p-4'>
            <h2 className='mb-3 font-semibold text-gray-900'>Recent points</h2>
            {me.recent.length === 0 ? (
              <p className='text-sm text-gray-500'>Finish a lesson to earn your first points.</p>
            ) : (
              <ul className='divide-y divide-gray-100'>
                {me.recent.map(r => (
                  <li key={r.id} className='flex items-center justify-between gap-3 py-2 text-sm'>
                    <span>
                      <span className='text-gray-900'>{REASON_LABEL[r.reason] ?? r.reason}</span>
                      {r.note && <span className='block text-xs text-gray-500'>{r.note}</span>}
                      <span className='block text-xs text-gray-400'>{day(r.createdAt)}</span>
                    </span>
                    <span className={`tabular-nums font-semibold ${r.points < 0 ? "text-red-600" : "text-emerald-600"}`}>
                      {r.points > 0 ? "+" : ""}
                      {n(r.points)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
