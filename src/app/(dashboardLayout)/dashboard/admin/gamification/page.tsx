"use client";

import { Save, SlidersHorizontal } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiClient } from "@/lib/api/client";
import type { GamificationOverview, GamificationSettings } from "@/lib/gamification/types";
import { buttonClass, cardClass, EmptyRow, inputClass, Notice, StatTile } from "../AdminUi";
import { SectionHeader } from "../Components";
import HomepageGamesSettings from "./HomepageGamesSettings";

type PointsForm = Pick<
  GamificationSettings,
  | "isEnabled"
  | "lessonPoints"
  | "coursePoints"
  | "quizPoints"
  | "reviewPoints"
  | "redeemEnabled"
  | "pointsPerTaka"
  | "minRedeemPoints"
  | "redeemValidDays"
>;

type NumberField = Exclude<keyof PointsForm, "isEnabled" | "redeemEnabled">;

const REDEEM_FIELDS: { key: NumberField; label: string; min: number }[] = [
  { key: "pointsPerTaka", label: "Points for ৳1 off", min: 1 },
  { key: "minRedeemPoints", label: "Minimum points per coupon", min: 1 },
  { key: "redeemValidDays", label: "Days a coupon stays valid", min: 1 },
];

const POINT_FIELDS: { key: NumberField; label: string }[] = [
  { key: "lessonPoints", label: "Lesson completed" },
  { key: "coursePoints", label: "Course completed" },
  { key: "quizPoints", label: "Quiz passed (first pass)" },
  { key: "reviewPoints", label: "Review posted" },
];

const n = (v: number) => v.toLocaleString("en-US");

export default function AdminGamificationPage() {
  const [overview, setOverview] = useState<GamificationOverview | null>(null);
  const [form, setForm] = useState<PointsForm | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [adjust, setAdjust] = useState({ email: "", points: "", note: "" });
  const [adjusting, setAdjusting] = useState(false);

  const load = useCallback(async () => {
    const [o, s] = await Promise.all([
      apiClient.get<GamificationOverview>("/gamification/admin/overview"),
      apiClient.get<GamificationSettings>("/gamification/admin/settings"),
    ]);
    if (o.success && o.data) setOverview(o.data);
    else setError(o.message ?? "Could not load gamification.");
    if (s.success && s.data) {
      const d = s.data;
      setForm({
        isEnabled: d.isEnabled,
        lessonPoints: d.lessonPoints,
        coursePoints: d.coursePoints,
        quizPoints: d.quizPoints,
        reviewPoints: d.reviewPoints,
        redeemEnabled: d.redeemEnabled,
        pointsPerTaka: d.pointsPerTaka,
        minRedeemPoints: d.minRedeemPoints,
        redeemValidDays: d.redeemValidDays,
      });
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    if (!form) return;
    setSaving(true);
    const r = await apiClient.patch("/gamification/admin/settings", form);
    setSaving(false);
    if (!r.success) {
      setError(r.message ?? "Could not save settings.");
      return;
    }
    setError(null);
    setNotice("Points settings saved. New activity uses these values; points already earned stay as they are.");
    void load();
  };

  const submitAdjust = async () => {
    const points = Number(adjust.points);
    if (!Number.isInteger(points) || points === 0) {
      setError("Enter a whole number of points, positive to add or negative to remove.");
      return;
    }
    setAdjusting(true);
    const r = await apiClient.post<{ total: number }>("/gamification/admin/points", {
      email: adjust.email.trim(),
      points,
      note: adjust.note.trim(),
    });
    setAdjusting(false);
    if (!r.success) {
      setError(r.message ?? "Could not adjust points.");
      return;
    }
    setError(null);
    setNotice(`Points adjusted. ${adjust.email.trim()} now has ${n(r.data?.total ?? 0)} points.`);
    setAdjust({ email: "", points: "", note: "" });
    void load();
  };

  return (
    <div className='animate-[pageEnter_0.3s_ease-out]'>
      <SectionHeader
        title='Gamification'
        sub='Students earn points for finishing lessons and courses, passing quizzes and writing reviews.'
      />
      {notice && <Notice tone='success'>{notice}</Notice>}
      {error && <Notice tone='error'>{error}</Notice>}

      <div className='mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3'>
        <StatTile label='Points awarded, all time' value={overview ? n(overview.totalPoints) : "…"} tone='text-orange-400' />
        <StatTile label='Points, last 30 days' value={overview ? n(overview.pointsLast30Days) : "…"} tone='text-amber-400' />
        <StatTile label='Students earning, last 30 days' value={overview ? n(overview.activeEarnersLast30Days) : "…"} />
        <StatTile label='Points spent on coupons' value={overview ? n(overview.redemptions.pointsSpent) : "…"} tone='text-emerald-400' />
        <StatTile
          label='Reward coupons used / issued'
          value={overview ? `${n(overview.redemptions.couponsUsed)} / ${n(overview.redemptions.couponsIssued)}` : "…"}
          tone='text-emerald-400'
        />
        <StatTile
          label='Discount given by reward coupons'
          value={overview ? `৳${n(overview.redemptions.discountGiven)}` : "…"}
          tone='text-emerald-400'
        />
      </div>

      <HomepageGamesSettings />

      <div className='mb-6 grid grid-cols-1 gap-6 xl:grid-cols-2'>
        <section className={`${cardClass} p-5`}>
          <h3 className='mb-4 flex items-center gap-2 font-semibold text-slate-100'>
            <SlidersHorizontal size={16} className='text-orange-400' /> Points per action
          </h3>
          {!form ? (
            <EmptyRow>Loading settings…</EmptyRow>
          ) : (
            <div className='grid gap-3'>
              <label className='flex cursor-pointer items-center gap-2 text-sm text-slate-300'>
                <input
                  type='checkbox'
                  checked={form.isEnabled}
                  onChange={e => setForm({ ...form, isEnabled: e.target.checked })}
                  className='accent-orange-500'
                />
                Points and achievements are on
              </label>
              {POINT_FIELDS.map(f => (
                <label key={f.key} className='flex items-center justify-between gap-4 text-sm text-slate-300'>
                  {f.label}
                  <input
                    type='number'
                    min={0}
                    max={10000}
                    value={form[f.key]}
                    onChange={e => setForm({ ...form, [f.key]: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}
                    className={`${inputClass} w-28 text-right`}
                  />
                </label>
              ))}
              <div className='mt-2 border-t border-slate-800 pt-3'>
                <label className='flex cursor-pointer items-center gap-2 text-sm text-slate-300'>
                  <input
                    type='checkbox'
                    checked={form.redeemEnabled}
                    onChange={e => setForm({ ...form, redeemEnabled: e.target.checked })}
                    className='accent-orange-500'
                  />
                  Students can spend points on a coupon
                </label>
              </div>
              {REDEEM_FIELDS.map(f => (
                <label key={f.key} className='flex items-center justify-between gap-4 text-sm text-slate-300'>
                  {f.label}
                  <input
                    type='number'
                    min={f.min}
                    value={form[f.key]}
                    onChange={e => setForm({ ...form, [f.key]: Math.max(f.min, Math.floor(Number(e.target.value) || f.min)) })}
                    className={`${inputClass} w-28 text-right`}
                  />
                </label>
              ))}
              <p className='text-xs text-slate-500'>
                Reward coupons are one-time, platform-funded taka discounts that only the student can use. At these settings{" "}
                {form.minRedeemPoints.toLocaleString("en-US")} points buy ৳
                {Math.ceil(form.minRedeemPoints / Math.max(1, form.pointsPerTaka)).toLocaleString("en-US")} off.
              </p>
              <div className='flex justify-end'>
                <button type='button' disabled={saving} onClick={() => void save()} className={buttonClass.primary}>
                  <Save size={13} /> {saving ? "Saving…" : "Save"}
                </button>
              </div>
            </div>
          )}
        </section>

        <section className={`${cardClass} p-5`}>
          <h3 className='mb-1 font-semibold text-slate-100'>Adjust a student&apos;s points</h3>
          <p className='mb-4 text-xs text-slate-400'>For corrections or rewards. The note is shown to the student and kept in the audit log.</p>
          <div className='grid gap-3'>
            <input
              className={inputClass}
              type='email'
              placeholder='Student email'
              value={adjust.email}
              onChange={e => setAdjust({ ...adjust, email: e.target.value })}
            />
            <input
              className={inputClass}
              type='number'
              placeholder='Points, e.g. 50 or -20'
              value={adjust.points}
              onChange={e => setAdjust({ ...adjust, points: e.target.value })}
            />
            <input
              className={inputClass}
              placeholder='Note'
              maxLength={300}
              value={adjust.note}
              onChange={e => setAdjust({ ...adjust, note: e.target.value })}
            />
            <div className='flex justify-end'>
              <button
                type='button'
                disabled={adjusting || !adjust.email.trim() || adjust.note.trim().length < 3 || !adjust.points}
                onClick={() => void submitAdjust()}
                className={buttonClass.primary}
              >
                {adjusting ? "Saving…" : "Apply"}
              </button>
            </div>
          </div>
        </section>
      </div>

      <div className='grid grid-cols-1 gap-6 xl:grid-cols-2'>
        <section className={`${cardClass} overflow-x-auto`}>
          <h3 className='px-5 pt-5 font-semibold text-slate-100'>Top students, all time</h3>
          {!overview && !error && <EmptyRow>Loading…</EmptyRow>}
          {overview?.topLearners.length === 0 && <EmptyRow>No points earned yet.</EmptyRow>}
          {overview && overview.topLearners.length > 0 && (
            <table className='mt-3 w-full text-left text-sm'>
              <thead className='border-b border-slate-800 font-mono text-[10px] uppercase tracking-widest text-slate-500'>
                <tr>
                  <th className='px-5 py-2 font-medium'>Rank</th>
                  <th className='px-3 py-2 font-medium'>Student</th>
                  <th className='px-5 py-2 text-right font-medium'>Points</th>
                </tr>
              </thead>
              <tbody>
                {overview.topLearners.map(l => (
                  <tr key={l.userId} className='border-b border-slate-800/70 last:border-0'>
                    <td className='px-5 py-2 font-mono text-slate-400'>#{l.rank}</td>
                    <td className='px-3 py-2 text-slate-100'>{l.name}</td>
                    <td className='px-5 py-2 text-right font-semibold tabular-nums text-orange-400'>{n(l.points)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className={`${cardClass} overflow-x-auto`}>
          <h3 className='px-5 pt-5 font-semibold text-slate-100'>Achievements</h3>
          {overview && (
            <table className='mt-3 w-full text-left text-sm'>
              <thead className='border-b border-slate-800 font-mono text-[10px] uppercase tracking-widest text-slate-500'>
                <tr>
                  <th className='px-5 py-2 font-medium'>Achievement</th>
                  <th className='px-5 py-2 text-right font-medium'>Students</th>
                </tr>
              </thead>
              <tbody>
                {overview.achievements.map(a => (
                  <tr key={a.code} className='border-b border-slate-800/70 last:border-0'>
                    <td className='px-5 py-2'>
                      <div className='text-slate-100'>{a.title}</div>
                      <div className='text-xs text-slate-500'>{a.description}</div>
                    </td>
                    <td className='px-5 py-2 text-right tabular-nums text-slate-300'>{n(a.earnedBy ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  );
}
