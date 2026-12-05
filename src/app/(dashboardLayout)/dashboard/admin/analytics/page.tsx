"use client";

import { useCallback, useEffect, useState } from "react";
import { apiClient } from "@/lib/api/client";
import { cardClass, EmptyRow, formatMoney, Notice } from "../AdminUi";
import { SectionHeader } from "../Components";

type Totals = { revenue: number; orders: number; newUsers: number; enrollments: number; views: number };
type Point = { day: string; value: number };
type TopCourse = { id: string; title: string; views: number; enrollments: number };
type Analytics = {
  days: number;
  current: Totals;
  previous: Totals;
  series: { revenue: Point[]; signups: Point[]; views: Point[] };
  viewsByType: Partial<Record<"COURSE" | "BOOK" | "PROFILE", number>>;
  topViewedCourses: TopCourse[];
  topEnrolledCourses: TopCourse[];
};

const RANGES = [7, 30, 90, 365] as const;

/** Fills missing days with 0 so the bars line up with the calendar. */
function fillDays(points: Point[], days: number): Point[] {
  const byDay = new Map(points.map(p => [p.day, p.value]));
  const out: Point[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86_400_000);
    const key = d.toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
    out.push({ day: key, value: byDay.get(key) ?? 0 });
  }
  return out;
}

function Change({ now, before }: { now: number; before: number }) {
  if (before === 0) return <span className='text-xs text-slate-500'>{now > 0 ? "new this period" : "no change"}</span>;
  const pct = Math.round(((now - before) / before) * 100);
  return (
    <span className={`text-xs ${pct > 0 ? "text-emerald-400" : pct < 0 ? "text-red-400" : "text-slate-500"}`}>
      {pct > 0 ? "▲" : pct < 0 ? "▼" : "•"} {Math.abs(pct)}% vs previous {pct === 0 ? "" : "period"}
    </span>
  );
}

/** One-series bar chart: bars anchored to the baseline, hover shows the exact value. */
function Bars({ title, points, format }: { title: string; points: Point[]; format: (n: number) => string }) {
  const max = Math.max(1, ...points.map(p => p.value));
  const total = points.reduce((s, p) => s + p.value, 0);
  const [hover, setHover] = useState<Point | null>(null);
  const label = (day: string) => new Date(`${day}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return (
    <div className={`${cardClass} p-5`}>
      <div className='mb-3 flex items-baseline justify-between gap-2'>
        <h3 className='font-semibold text-slate-100'>{title}</h3>
        <span className='text-xs text-slate-400'>{hover ? `${label(hover.day)}: ${format(hover.value)}` : `Total ${format(total)}`}</span>
      </div>
      <div className='flex h-36 items-end gap-[2px] border-b border-slate-700' onMouseLeave={() => setHover(null)}>
        {points.map(p => (
          <div
            key={p.day}
            className='group flex h-full flex-1 items-end'
            onMouseEnter={() => setHover(p)}
            onFocus={() => setHover(p)}
            tabIndex={0}
            role='img'
            aria-label={`${label(p.day)}: ${format(p.value)}`}
          >
            <div
              className={`w-full rounded-t-[4px] ${hover?.day === p.day ? "bg-orange-300" : "bg-orange-500"}`}
              style={{ height: p.value > 0 ? `${Math.max(2, (p.value / max) * 100)}%` : "0" }}
            />
          </div>
        ))}
      </div>
      <div className='mt-1 flex justify-between text-[10px] text-slate-500'>
        <span>{points[0] ? label(points[0].day) : ""}</span>
        <span>{points.at(-1) ? label(points.at(-1)!.day) : ""}</span>
      </div>
      <details className='mt-2 text-xs text-slate-400'>
        <summary className='cursor-pointer'>Show as table</summary>
        <table className='mt-2 w-full'>
          <tbody>
            {points
              .filter(p => p.value > 0)
              .map(p => (
                <tr key={p.day} className='border-b border-slate-800/70'>
                  <td className='py-1'>{label(p.day)}</td>
                  <td className='py-1 text-right text-slate-200'>{format(p.value)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

function CourseTable({ title, rows, metric }: { title: string; rows: TopCourse[]; metric: "views" | "enrollments" }) {
  return (
    <div className={`${cardClass} overflow-hidden`}>
      <h3 className='px-5 pt-5 font-semibold text-slate-100'>{title}</h3>
      {rows.length === 0 ? (
        <EmptyRow>No data for this period yet.</EmptyRow>
      ) : (
        <table className='mt-3 w-full text-left text-sm'>
          <thead className='border-b border-slate-800 font-mono text-[10px] uppercase tracking-widest text-slate-500'>
            <tr>
              <th className='px-5 py-2 font-medium'>Course</th>
              <th className='px-3 py-2 text-right font-medium'>Views</th>
              <th className='px-5 py-2 text-right font-medium'>Enrollments</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id} className='border-b border-slate-800/70 last:border-0'>
                <td className='px-5 py-2 text-slate-200'>{r.title}</td>
                <td className={`px-3 py-2 text-right ${metric === "views" ? "font-semibold text-slate-100" : "text-slate-400"}`}>{r.views.toLocaleString()}</td>
                <td className={`px-5 py-2 text-right ${metric === "enrollments" ? "font-semibold text-slate-100" : "text-slate-400"}`}>
                  {r.enrollments.toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default function AnalyticsPage() {
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const [data, setData] = useState<Analytics | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setData(null);
    const r = await apiClient.get<Analytics>(`/platform/admin/analytics?days=${days}`);
    if (r.success && r.data) {
      setData(r.data);
      setError(null);
    } else setError(r.message ?? "Could not load analytics.");
  }, [days]);
  useEffect(() => {
    void load();
  }, [load]);

  const tiles: [string, keyof Totals, (n: number) => string][] = [
    ["Revenue", "revenue", n => formatMoney(n)],
    ["Paid orders", "orders", n => n.toLocaleString()],
    ["New users", "newUsers", n => n.toLocaleString()],
    ["Enrollments", "enrollments", n => n.toLocaleString()],
    ["Page views", "views", n => n.toLocaleString()],
  ];

  return (
    <div className='animate-[pageEnter_0.3s_ease-out]'>
      <SectionHeader title='Analytics' sub='Sales, sign-ups and views. Days are counted in Bangladesh time.' />
      <div className='mb-5 flex flex-wrap gap-2' role='radiogroup' aria-label='Time range'>
        {RANGES.map(r => (
          <button
            key={r}
            type='button'
            role='radio'
            aria-checked={days === r}
            onClick={() => setDays(r)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              days === r ? "bg-orange-500 text-white" : "border border-slate-800 text-slate-400 hover:bg-slate-800"
            }`}
          >
            Last {r === 365 ? "12 months" : `${r} days`}
          </button>
        ))}
      </div>
      {error && <Notice tone='error'>{error}</Notice>}
      {!data && !error && <EmptyRow>Loading analytics…</EmptyRow>}
      {data && (
        <>
          <div className='mb-5 grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-5'>
            {tiles.map(([label, key, fmt]) => (
              <div key={key} className='rounded-2xl border border-slate-800 bg-slate-900 p-5'>
                <div className='mb-1 text-[22px] font-bold text-slate-100'>{fmt(data.current[key])}</div>
                <div className='font-mono text-[11px] uppercase tracking-widest text-slate-500'>{label}</div>
                <Change now={data.current[key]} before={data.previous[key]} />
              </div>
            ))}
          </div>
          <div className='mb-5 grid grid-cols-1 gap-4 xl:grid-cols-3'>
            <Bars title='Revenue per day' points={fillDays(data.series.revenue, Math.min(days, 90))} format={n => formatMoney(n)} />
            <Bars title='Sign-ups per day' points={fillDays(data.series.signups, Math.min(days, 90))} format={n => n.toLocaleString()} />
            <Bars title='Page views per day' points={fillDays(data.series.views, Math.min(days, 90))} format={n => n.toLocaleString()} />
          </div>
          {days === 365 && <p className='-mt-3 mb-5 text-xs text-slate-500'>Daily charts show the last 90 days; the totals above cover 12 months.</p>}
          <p className='mb-5 text-xs text-slate-500'>
            Views this period: {(data.viewsByType.COURSE ?? 0).toLocaleString()} course pages, {(data.viewsByType.BOOK ?? 0).toLocaleString()} book pages,{" "}
            {(data.viewsByType.PROFILE ?? 0).toLocaleString()} instructor profiles. View tracking started with this update, so earlier periods show none.
          </p>
          <div className='grid grid-cols-1 gap-4 xl:grid-cols-2'>
            <CourseTable title='Most viewed courses' rows={data.topViewedCourses} metric='views' />
            <CourseTable title='Most enrolled courses' rows={data.topEnrolledCourses} metric='enrollments' />
          </div>
        </>
      )}
    </div>
  );
}
