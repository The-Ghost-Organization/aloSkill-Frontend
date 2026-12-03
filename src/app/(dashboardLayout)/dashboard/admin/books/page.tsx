import { Plus } from "lucide-react";
import Link from "next/link";
import { Badge, SectionHeader } from "../Components";
import { BookActionButtonApprove, BookActionButtonEditandView } from "./BookComponents";
import BulkBookImportModal from "./BulkBookImportModal";
import { getBookData } from "./action";
import type { WeeklyBookMetrics } from "./books.types";

const currency = (amount: number) =>
  `৳ ${amount.toLocaleString("en-BD", { maximumFractionDigits: 2 })}`;

function Trend({
  current,
  previous,
  values,
  previousValues,
}: {
  current: number;
  previous: number;
  values: number[];
  previousValues: number[];
}) {
  const delta = previous ? ((current - previous) / Math.abs(previous)) * 100 : null;
  const max = Math.max(1, ...values, ...previousValues);
  const points = (items: number[]) =>
    items.map((value, index) => `${index * 20},${31 - (value / max) * 27}`).join(" ");
  return (
    <div className='mt-3 flex items-center justify-between gap-2'>
      <span
        className={`text-[11px] font-semibold ${delta === null ? "text-slate-400" : delta >= 0 ? "text-emerald-400" : "text-red-400"}`}
      >
        {delta === null
          ? current
            ? "New this week"
            : "No previous sales"
          : `${delta >= 0 ? "+" : ""}${delta.toFixed(1)}% vs last week`}
      </span>
      <svg
        viewBox='0 0 120 35'
        className='h-9 w-24 shrink-0'
        role='img'
        aria-label='Daily trend compared with last week'
      >
        <polyline
          fill='none'
          stroke='#64748b'
          strokeWidth='1.5'
          strokeDasharray='3 3'
          points={points(previousValues)}
        />
        <polyline
          fill='none'
          stroke={delta !== null && delta < 0 ? "#f87171" : "#34d399"}
          strokeWidth='2'
          points={points(values)}
        />
      </svg>
    </div>
  );
}

function MetricCard({
  label,
  value,
  color,
  current,
  previous,
  kind,
}: {
  label: string;
  value: string | number;
  color: string;
  current?: WeeklyBookMetrics;
  previous?: WeeklyBookMetrics;
  kind?: "units" | "sales" | "revenue";
}) {
  const dailyKey =
    kind === "units" ? "dailyUnits" : kind === "sales" ? "dailySales" : "dailyRevenue";
  return (
    <div className='min-w-0 rounded border border-slate-800 bg-slate-900 p-4'>
      <p
        className={`truncate font-sans text-xl font-bold ${color}`}
        title={String(value)}
      >
        {value}
      </p>
      <p className='mt-1 font-mono text-[10px] uppercase tracking-wide text-slate-500'>{label}</p>
      {kind && current && previous && (
        <Trend
          current={current[kind]}
          previous={previous[kind]}
          values={current[dailyKey]}
          previousValues={previous[dailyKey]}
        />
      )}
    </div>
  );
}

export default async function BooksPage() {
  const data = await getBookData();
  const bookData = data?.data;

  return (
    <div className='animate-slide-up'>
      <SectionHeader
        title='Books & Products'
        sub='Manage digital and physical book inventory'
        action={
          <div className='flex flex-wrap items-center gap-2'>
            <BulkBookImportModal />
            <Link
              href='/dashboard/admin/books/upload-books'
              className="inline-flex items-center gap-1.5 rounded bg-linear-to-br from-orange to-orange-dark px-4 py-2.5 font-sans text-[13px] font-semibold text-white"
            >
              <Plus size={14} /> Add Book
            </Link>
          </div>
        }
      />

      {/* KPI Grid */}
      <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mb-6'>
        {[
          {
            l: "Total Books",
            v: bookData?.totalBooks,
            text: "text-blue-400",
            border: "after:bg-blue-400",
          },
          {
            l: "Digital Sales",
            v: bookData?.totalSold,
            text: "text-emerald-400",
            border: "after:bg-emerald-400",
          },
          {
            l: "Physical Stock",
            v: bookData?.totalStock,
            text: "text-orange",
            border: "after:bg-orange-500",
          },
          {
            l: "Total Revenue",
            v: bookData?.totalRevenue,
            text: "text-purple-400",
            border: "after:bg-purple-400",
          },
        ].map(s => (
          <div
            key={s.l}
            className={`group relative bg-slate-900 border border-slate-800 rounded p-3 pl-4 transition-all duration-250 hover:border-slate-700 hover:-translate-y-0.5 hover:shadow-2xl hover:shadow-black/40 overflow-hidden after:content-[''] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:opacity-40 hover:after:opacity-100 after:transition-opacity ${s.border}`}
          >
            <div className={`font-sans text-2xl font-bold mb-1 ${s.text}`}>{s.v}</div>
            <div className='font-sans text-xs uppercase tracking-widest text-soft'>
              {s.l}
            </div>
          </div>
        ))}
      </div>

      {/* Table Card */}
      <div className='border border-slate-800 rounded relative overflow-hidden'>
        <div className='overflow-x-auto'>
          <table className='w-full border-collapse'>
            <thead>
              <tr className='border-b border-slate-800'>
                {[
                  "Sr.",
                  "Title",
                  "Author",
                  "Type",
                  "Price",
                  "Sales",
                  "Revenue",
                  "Stock",
                  "Status",
                  "Actions",
                ].map(h => (
                  <th
                    key={h}
                    className='bg-slate-900 text-soft text-xs font-semibold uppercase tracking-widest p-3.5 px-4.5 text-left font-sans border-b border-slate-800'
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className='divide-y divide-slate-800'>
              {bookData?.bookBreakdown.map((b, i) => {
                const salePrice = b.physicalSalePrice ?? b.physicalRegularPrice ?? 0;
                const regularPrice = b.physicalRegularPrice ?? b.digitalRegularPrice ?? 0;
                return (
                  <tr
                    key={i + b.title.slice(0, 5)}
                    className='transition-colors hover:bg-slate-800/60'
                  >
                    <td className='p-4 px-4.5 text-sm text-text font-semibold'>
                      {i + 1 + "."}
                    </td>
                    <td className='p-4 px-4.5 text-sm text-text font-semibold'>
                      {b.title.length > 20 ? b.title.slice(0, 20) + "..." : b.title}
                    </td>
                    <td className='p-4 px-4.5 text-sm text-soft'>{b.author}</td>
                    <td className='p-4 px-4.5 flex flex-col items-center gap-1'>
                      <Badge
                        fontSize='9'
                        variant={b.formats.includes("Hardcover") ? "blue" : "orange"}
                      >
                        {b.formats[0]}
                      </Badge>
                      {b.formats.length > 1 && (
                        <Badge
                          fontSize='9'
                          variant={b.formats.includes("Hardcover") ? "blue" : "orange"}
                        >
                          {b.formats[1]}
                        </Badge>
                      )}
                    </td>
                    <td className='p-4 px-4.5 text-sm text-text font-sans font-semibold'>
                      ৳ {salePrice}
                    </td>
                    <td className="p-4 px-4.5 text-text font-sans text-sm!">
                      {b.orderItem.length}
                    </td>
                    <td className='p-4 px-4.5 text-sm text-emerald-400 font-sans font-semibold'>
                      ${b.totalEarning}
                    </td>
                    <td
                      className={`p-4 px-4.5 text-sm font-sans ${
                        b.stock === null
                          ? "text-soft"
                          : b.stock < 20
                            ? "text-red-500"
                            : "text-soft"
                      }`}
                    >
                      {b.stock === null ? "∞" : b.stock}
                    </td>
                    <td className='p-4 px-4.5'>
                      <Badge variant={b.status === "APPROVED" ? "green" : "orange"}>
                        {b.status}
                      </Badge>
                    </td>
                    <td className='p-4 px-4.5'>
                      <div className='flex gap-2'>
                        <BookActionButtonEditandView bookId={b.id} />
                        {b.status === "PENDING" && (
                          <BookActionButtonApprove
                            bookId={b.id}
                            bookData={bookData}
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
