"use client";

import { ChevronLeft, ChevronRight, Eye, EyeOff } from "lucide-react";
import type React from "react";
import { useEffect, useState } from "react";

/** Small shared building blocks for the data-backed admin pages. */

export const cardClass =
  "bg-slate-900 border border-slate-800 rounded-2xl relative overflow-hidden before:absolute before:inset-0 before:bg-linear-to-br before:from-white/5 before:to-transparent before:pointer-events-none";

export const inputClass =
  "bg-slate-950 border border-slate-800 rounded-lg py-2 px-3 text-[13px] text-slate-100 outline-none transition-all focus:border-orange-500 focus:ring-3 focus:ring-orange-500/10 disabled:opacity-60";

export const buttonClass = {
  ghost:
    "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-sans font-semibold text-xs transition-all cursor-pointer bg-transparent text-slate-300 border border-slate-800 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-50 disabled:cursor-not-allowed",
  danger:
    "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-sans font-semibold text-xs transition-all cursor-pointer bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 disabled:opacity-50 disabled:cursor-not-allowed",
  success:
    "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-sans font-semibold text-xs transition-all cursor-pointer bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 disabled:opacity-50 disabled:cursor-not-allowed",
  primary:
    "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-sans font-semibold text-xs text-white bg-linear-to-br from-orange-500 to-orange-700 shadow-lg shadow-orange-500/25 transition-all hover:shadow-orange-500/40 disabled:opacity-50 disabled:cursor-not-allowed",
};

export type Pagination = { page: number; limit: number; total: number; hasMore: boolean };

export function StatTile({ label, value, tone = "text-blue-400" }: { label: string; value: React.ReactNode; tone?: string }) {
  return (
    <div className='bg-slate-900 border border-slate-800 rounded-2xl p-5'>
      <div className={`font-sans text-[22px] font-bold mb-1 ${tone}`}>{value}</div>
      <div className='font-mono text-[11px] uppercase tracking-widest text-slate-500'>{label}</div>
    </div>
  );
}

export function FilterSelect<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
}) {
  return (
    <label className='flex flex-col gap-1'>
      <span className='font-mono text-[10px] uppercase tracking-widest text-slate-500'>{label}</span>
      <select value={value} onChange={e => onChange(e.target.value as T)} className={`${inputClass} cursor-pointer`}>
        {options.map(([v, text]) => (
          <option key={v} value={v} className='bg-slate-900'>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Pager({ pagination, onPage }: { pagination: Pagination | null; onPage: (page: number) => void }) {
  if (!pagination || pagination.total === 0) return null;
  const pages = Math.max(1, Math.ceil(pagination.total / pagination.limit));
  return (
    <div className='flex items-center justify-between gap-3 border-t border-slate-800 px-5 py-3 text-xs text-slate-400'>
      <span>
        Page {pagination.page} of {pages} · {pagination.total.toLocaleString()} total
      </span>
      <div className='flex gap-2'>
        <button
          type='button'
          className={buttonClass.ghost}
          disabled={pagination.page <= 1}
          onClick={() => onPage(pagination.page - 1)}
          aria-label='Previous page'
        >
          <ChevronLeft size={14} />
        </button>
        <button
          type='button'
          className={buttonClass.ghost}
          disabled={!pagination.hasMore}
          onClick={() => onPage(pagination.page + 1)}
          aria-label='Next page'
        >
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}

export function Notice({ tone, children }: { tone: "error" | "success" | "info"; children: React.ReactNode }) {
  const cls =
    tone === "error"
      ? "border-red-500/30 bg-red-500/10 text-red-300"
      : tone === "success"
        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
        : "border-slate-700 bg-slate-950 text-slate-300";
  return (
    <p role='status' className={`mb-4 rounded-lg border px-3.5 py-2.5 text-sm ${cls}`}>
      {children}
    </p>
  );
}

export function EmptyRow({ children }: { children: React.ReactNode }) {
  return <div className='px-6 py-12 text-center text-sm text-slate-500'>{children}</div>;
}

export const formatDateTime = (value: string | null | undefined): string =>
  value
    ? new Date(value).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "—";

export const formatMoney = (value: number, currency = "BDT"): string =>
  `${currency === "BDT" ? "৳" : `${currency} `}${value.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

/** Builds a query string, skipping empty values. */
export const toQuery = (params: Record<string, string | number | undefined | null>): string => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
};

/** Debounces a fast-changing value such as a search box. */
export function useDebounced<T>(value: T, delay = 350): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

/**
 * Password input with a show/hide (eye) toggle. Accepts the usual input props;
 * `className` styles the input itself, `wrapperClassName` the surrounding box.
 */
export function PasswordInput({
  className = "",
  wrapperClassName = "",
  ...props
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & { wrapperClassName?: string }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className={`relative ${wrapperClassName}`}>
      <input {...props} type={visible ? "text" : "password"} className={`${className} pr-10`} />
      <button
        type='button'
        onClick={() => setVisible(v => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        title={visible ? "Hide password" : "Show password"}
        className='absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-500 transition-colors hover:text-slate-200 focus-visible:text-slate-200 focus-visible:outline-none'
      >
        {visible ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}
