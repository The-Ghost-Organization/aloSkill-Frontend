"use client";

import { RefreshCw, Save, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiClient } from "@/lib/api/client";
import {
  type GamificationSettings,
  type InstructorTier,
  type InstructorTierRow,
  TIER_LABEL,
  type TierThresholds,
} from "@/lib/gamification/types";
import {
  buttonClass,
  cardClass,
  EmptyRow,
  FilterSelect,
  formatDateTime,
  formatMoney,
  inputClass,
  Notice,
  Pager,
  type Pagination,
  toQuery,
  useDebounced,
} from "../AdminUi";
import { SectionHeader } from "../Components";

const TIER_STYLE: Record<InstructorTier, string> = {
  NONE: "bg-slate-800 text-slate-400",
  GOLD: "bg-amber-400/10 text-amber-300",
  PLATINUM: "bg-sky-400/10 text-sky-300",
  PREMIUM: "bg-orange-500/15 text-orange-300",
};

const TIER_FILTER = [
  ["", "All tiers"],
  ["PREMIUM", "Premium"],
  ["PLATINUM", "Platinum"],
  ["GOLD", "Gold"],
  ["NONE", "No badge"],
] as const;

const THRESHOLD_FIELDS: { key: keyof TierThresholds; label: string; step: number }[] = [
  { key: "minRating", label: "Average rating (0 to 5)", step: 0.1 },
  { key: "minStudents", label: "Students", step: 1 },
  { key: "minRevenue", label: "Net sales (BDT)", step: 1000 },
  { key: "minCompletion", label: "Completion rate (%)", step: 1 },
];

function TierPill({ tier }: { tier: InstructorTier }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${TIER_STYLE[tier]}`}>{TIER_LABEL[tier]}</span>;
}

export default function AdminBadgesPage() {
  const [search, setSearch] = useState("");
  const q = useDebounced(search);
  const [tier, setTier] = useState<"" | InstructorTier>("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<InstructorTierRow[] | null>(null);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [settings, setSettings] = useState<Pick<GamificationSettings, "gold" | "platinum"> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await apiClient.get<{ instructors: InstructorTierRow[]; total: number; page: number; limit: number }>(
      `/gamification/admin/tiers${toQuery({ search: q, tier, page, limit: 20 })}`,
    );
    if (r.success && r.data) {
      setRows(r.data.instructors);
      setPagination({
        page: r.data.page,
        limit: r.data.limit,
        total: r.data.total,
        hasMore: r.data.page * r.data.limit < r.data.total,
      });
      setError(null);
    } else setError(r.message ?? "Could not load instructor badges.");
  }, [q, tier, page]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => setPage(1), [q, tier]);
  useEffect(() => {
    void apiClient.get<GamificationSettings>("/gamification/admin/settings").then(r => {
      if (r.success && r.data) setSettings({ gold: r.data.gold, platinum: r.data.platinum });
    });
  }, []);

  const setOverride = async (row: InstructorTierRow, value: string) => {
    const manualTier = value === "auto" ? null : (value as InstructorTier);
    const r = await apiClient.patch(`/gamification/admin/tiers/${row.instructorId}`, { manualTier });
    if (!r.success) {
      setError(r.message ?? "Could not update the badge.");
      return;
    }
    setNotice(manualTier ? `${row.name} is now ${TIER_LABEL[manualTier]}.` : `${row.name} now follows the automatic rules.`);
    void load();
  };

  const recompute = async () => {
    setBusy(true);
    const r = await apiClient.post<{ instructors: number; changed: number }>("/gamification/admin/tiers/recompute", {});
    setBusy(false);
    if (!r.success) {
      setError(r.message ?? "Could not recalculate.");
      return;
    }
    setNotice(`Recalculated ${r.data?.instructors ?? 0} instructors. ${r.data?.changed ?? 0} changed tier.`);
    void load();
  };

  const saveThresholds = async () => {
    if (!settings) return;
    setBusy(true);
    const r = await apiClient.patch("/gamification/admin/settings", settings);
    setBusy(false);
    if (!r.success) {
      setError(r.message ?? "Could not save the rules.");
      return;
    }
    setError(null);
    setNotice("Badge rules saved. Use Recalculate now to apply them, or they apply in tonight's 3 AM run.");
  };

  const editThreshold = (level: "gold" | "platinum", key: keyof TierThresholds, value: string) =>
    setSettings(s => (s ? { ...s, [level]: { ...s[level], [key]: Number(value) || 0 } } : s));

  return (
    <div className='animate-[pageEnter_0.3s_ease-out]'>
      <SectionHeader
        title='Badges & Ranking'
        sub='Instructors earn Gold or Platinum automatically when they meet every rule. Premium is given by an admin.'
      />
      {notice && <Notice tone='success'>{notice}</Notice>}
      {error && <Notice tone='error'>{error}</Notice>}

      <section className={`${cardClass} mb-6 p-5`}>
        <div className='mb-4 flex flex-wrap items-center justify-between gap-3'>
          <h3 className='font-semibold text-slate-100'>Badge rules</h3>
          <div className='flex gap-2'>
            <button type='button' disabled={busy} onClick={() => void recompute()} className={buttonClass.ghost}>
              <RefreshCw size={13} /> Recalculate now
            </button>
            <button type='button' disabled={busy || !settings} onClick={() => void saveThresholds()} className={buttonClass.primary}>
              <Save size={13} /> Save rules
            </button>
          </div>
        </div>
        {!settings ? (
          <EmptyRow>Loading rules…</EmptyRow>
        ) : (
          <div className='overflow-x-auto'>
            <table className='w-full min-w-[520px] text-left text-sm'>
              <thead className='border-b border-slate-800 font-mono text-[10px] uppercase tracking-widest text-slate-500'>
                <tr>
                  <th className='py-2 pr-3 font-medium'>At least</th>
                  <th className='px-3 py-2 font-medium'>Gold</th>
                  <th className='px-3 py-2 font-medium'>Platinum</th>
                </tr>
              </thead>
              <tbody>
                {THRESHOLD_FIELDS.map(f => (
                  <tr key={f.key} className='border-b border-slate-800/70 last:border-0'>
                    <td className='py-2 pr-3 text-slate-300'>{f.label}</td>
                    {(["gold", "platinum"] as const).map(level => (
                      <td key={level} className='px-3 py-2'>
                        <input
                          type='number'
                          min={0}
                          step={f.step}
                          value={settings[level][f.key]}
                          onChange={e => editThreshold(level, f.key, e.target.value)}
                          className={`${inputClass} w-32`}
                          aria-label={`${level} ${f.label}`}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className='mt-3 text-xs text-slate-500'>
              Rating is the average of reviews on the instructor&apos;s courses. Students are distinct enrolled learners.
              Completion is the share of enrollments finished. Net sales are after discounts and refunds.
            </p>
          </div>
        )}
      </section>

      <div className={`${cardClass} mb-4 flex flex-wrap items-end gap-3 p-4`}>
        <span className='relative block w-full max-w-sm'>
          <Search size={14} className='absolute left-3 top-1/2 -translate-y-1/2 text-slate-500' />
          <input
            className={`${inputClass} w-full pl-8`}
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder='Instructor name or email'
            aria-label='Search instructors'
          />
        </span>
        <FilterSelect label='Tier' value={tier} options={TIER_FILTER} onChange={setTier} />
      </div>

      <div className={`${cardClass} overflow-x-auto`}>
        {!rows && !error && <EmptyRow>Loading instructors…</EmptyRow>}
        {rows?.length === 0 && <EmptyRow>No instructors found.</EmptyRow>}
        {rows && rows.length > 0 && (
          <table className='w-full min-w-[900px] text-left text-sm'>
            <thead className='border-b border-slate-800 font-mono text-[10px] uppercase tracking-widest text-slate-500'>
              <tr>
                <th className='px-5 py-3 font-medium'>Instructor</th>
                <th className='px-3 py-3 font-medium'>Badge</th>
                <th className='px-3 py-3 text-right font-medium'>Rating</th>
                <th className='px-3 py-3 text-right font-medium'>Students</th>
                <th className='px-3 py-3 text-right font-medium'>Completion</th>
                <th className='px-3 py-3 text-right font-medium'>Net sales</th>
                <th className='px-5 py-3 font-medium'>Override</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.instructorId} className='border-b border-slate-800/70 last:border-0'>
                  <td className='px-5 py-3'>
                    <div className='text-slate-100'>{r.name}</div>
                    <div className='text-xs text-slate-500'>{r.email}</div>
                  </td>
                  <td className='px-3 py-3'>
                    <TierPill tier={r.tier} />
                    {r.manualTier && (
                      <div className='mt-1 text-[11px] text-slate-500'>Set by admin (rules say {TIER_LABEL[r.computedTier]})</div>
                    )}
                  </td>
                  <td className='px-3 py-3 text-right tabular-nums text-slate-300'>
                    {r.metrics?.rating != null ? `${r.metrics.rating.toFixed(2)} (${r.metrics.reviewCount})` : "–"}
                  </td>
                  <td className='px-3 py-3 text-right tabular-nums text-slate-300'>{r.metrics ? r.metrics.students.toLocaleString("en-US") : "–"}</td>
                  <td className='px-3 py-3 text-right tabular-nums text-slate-300'>
                    {r.metrics?.completionRate != null ? `${r.metrics.completionRate}%` : "–"}
                  </td>
                  <td className='px-3 py-3 text-right tabular-nums text-slate-300'>{r.metrics ? formatMoney(r.metrics.revenue) : "–"}</td>
                  <td className='px-5 py-3'>
                    <select
                      value={r.manualTier ?? "auto"}
                      onChange={e => void setOverride(r, e.target.value)}
                      className={`${inputClass} cursor-pointer`}
                      aria-label={`Badge override for ${r.name}`}
                    >
                      <option value='auto' className='bg-slate-900'>Automatic</option>
                      <option value='PREMIUM' className='bg-slate-900'>Premium</option>
                      <option value='PLATINUM' className='bg-slate-900'>Platinum</option>
                      <option value='GOLD' className='bg-slate-900'>Gold</option>
                      <option value='NONE' className='bg-slate-900'>No badge</option>
                    </select>
                    {r.metrics && r.computedAt && <div className='mt-1 text-[11px] text-slate-500'>Checked {formatDateTime(r.computedAt)}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pager pagination={pagination} onPage={setPage} />
      </div>
    </div>
  );
}
