import InstructorPricing from "@/components/finance/InstructorPricing";
import { BookOpen, CircleDollarSign, Package, Plus, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { getInstructorBooks } from "./action";

const statusStyle: Record<string, string> = {
  APPROVED: "bg-emerald-100 text-emerald-700",
  PENDING: "bg-amber-100 text-amber-700",
  DRAFT: "bg-slate-100 text-muted",
};

const money = (value: number) => `৳ ${Number(value || 0).toLocaleString("en-BD")}`;

export default async function InstructorBooksPage() {
  const data = await getInstructorBooks();

  return (
    <div className='space-y-6'>
      <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
        <div>
          <h1 className='text-2xl font-bold tracking-tight text-navy sm:text-3xl'>My Books</h1>
          <p className='mt-1.5 max-w-2xl text-sm leading-6 text-muted'>
            Upload books and follow their admin-review status before publication.
          </p>
        </div>
        <Link
          href='/dashboard/instructor/books/upload-books'
          className='inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-orange-500/20 transition hover:bg-orange-600'
        >
          <Plus size={16} /> Upload Book
        </Link>
      </div>

      <InstructorPricing type='book' />

      {!data ? (
        <div className='rounded border border-red-200 bg-red-50 p-4 text-sm text-red-700'>
          Books could not be loaded. Please refresh or sign in again.
        </div>
      ) : (
        <>
          <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4'>
            {[
              { label: "My Books", value: data.totalBooks, icon: BookOpen },
              { label: "Copies Sold", value: data.totalSold, icon: ShoppingBag },
              { label: "Physical Stock", value: data.totalStock, icon: Package },
              { label: "Revenue", value: money(data.totalRevenue), icon: CircleDollarSign },
            ].map(item => (
              <div
                key={item.label}
                className='flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:border-slate-300 hover:shadow-md'
              >
                <div className='flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 text-orange-600'>
                  <item.icon size={20} />
                </div>
                <div>
                  <p className='text-2xl font-bold tracking-tight text-navy'>{item.value}</p>
                  <p className='text-xs text-muted'>{item.label}</p>
                </div>
              </div>
            ))}
          </div>

          <div className='overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm'>
            <div className='overflow-x-auto'>
              <table className='w-full min-w-[760px] text-left text-sm'>
                <thead className='border-b border-slate-200 bg-slate-50/80 text-xs uppercase tracking-[0.08em] text-muted'>
                  <tr>
                    <th className='px-4 py-3'>Book</th>
                    <th className='px-4 py-3'>Formats</th>
                    <th className='px-4 py-3'>Price</th>
                    <th className='px-4 py-3'>Stock</th>
                    <th className='px-4 py-3'>Sales</th>
                    <th className='px-4 py-3'>Status</th>
                    <th className='px-4 py-3 text-right'>Action</th>
                  </tr>
                </thead>
                <tbody className='divide-y divide-slate-100'>
                  {data.bookBreakdown.map(book => {
                    const price =
                      book.physicalSalePrice ??
                      book.physicalRegularPrice ??
                      book.digitalSalePrice ??
                      book.digitalRegularPrice ??
                      0;
                    return (
                      <tr
                        key={book.id}
                        className='transition hover:bg-orange-50/30'
                      >
                        <td className='px-4 py-3'>
                          <p className='font-semibold text-navy'>{book.title}</p>
                          <p className='text-xs text-muted'>{book.author}</p>
                        </td>
                        <td className='px-4 py-3 text-muted'>
                          {book.formats
                            .map(format => (format === "E_BOOK" ? "E-Book" : "Hardcover"))
                            .join(", ")}
                        </td>
                        <td className='px-4 py-3 font-medium text-navy'>{money(price)}</td>
                        <td className='px-4 py-3 text-muted'>{book.stock}</td>
                        <td className='px-4 py-3 text-muted'>{book.orderItem.length}</td>
                        <td className='px-4 py-3'>
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                              statusStyle[book.status] ?? statusStyle["DRAFT"]
                            }`}
                          >
                            {book.status}
                          </span>
                        </td>
                        <td className='px-4 py-3 text-right'>
                          <Link
                            href={`/dashboard/instructor/books/upload-books?editBookid=${book.id}`}
                            className='rounded-lg px-2.5 py-1.5 font-semibold text-orange-dark transition hover:bg-orange-50 hover:text-orange-dark'
                          >
                            {book.status === "DRAFT" ? "Edit & submit" : "Edit"}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                  {!data.bookBreakdown.length && (
                    <tr>
                      <td
                        colSpan={7}
                        className='px-4 py-12 text-center text-muted'
                      >
                        You have not uploaded a book yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {!!data.linkedBooks?.length && (
            <section
              aria-labelledby='linked-books-heading'
              className='overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm'
            >
              <div className='border-b border-slate-200 px-4 py-4'>
                <h2
                  id='linked-books-heading'
                  className='text-base font-semibold text-navy'
                >
                  Books you co-authored
                </h2>
                <p className='mt-1 text-xs leading-5 text-muted'>
                  You are listed as an author on these books, but another author owns them. Only the
                  owner can edit them and is paid for their sales, so they are not counted in your
                  totals above.
                </p>
              </div>
              <div className='overflow-x-auto'>
                <table className='w-full min-w-[640px] text-left text-sm'>
                  <thead className='border-b border-slate-200 bg-slate-50/80 text-xs uppercase tracking-[0.08em] text-muted'>
                    <tr>
                      <th className='px-4 py-3'>Book</th>
                      <th className='px-4 py-3'>Your role</th>
                      <th className='px-4 py-3'>Formats</th>
                      <th className='px-4 py-3'>Price</th>
                      <th className='px-4 py-3'>Copies sold</th>
                      <th className='px-4 py-3 text-right'>Action</th>
                    </tr>
                  </thead>
                  <tbody className='divide-y divide-slate-100'>
                    {data.linkedBooks.map(book => (
                      <tr
                        key={book.id}
                        className='transition hover:bg-orange-50/30'
                      >
                        <td className='px-4 py-3'>
                          <p className='font-semibold text-navy'>{book.title}</p>
                          <p className='text-xs text-muted'>{book.author}</p>
                        </td>
                        <td className='px-4 py-3'>
                          <span className='rounded-full bg-sky-100 px-2.5 py-1 text-xs font-semibold text-sky-700'>
                            {book.role === "AUTHOR" ? "Author" : "Co-author"}
                          </span>
                        </td>
                        <td className='px-4 py-3 text-muted'>
                          {book.formats
                            .map(format => (format === "E_BOOK" ? "E-Book" : "Hardcover"))
                            .join(", ")}
                        </td>
                        <td className='px-4 py-3 font-medium text-navy'>
                          {money(
                            Number(
                              book.physicalSalePrice ??
                                book.physicalRegularPrice ??
                                book.digitalSalePrice ??
                                book.digitalRegularPrice ??
                                0
                            )
                          )}
                        </td>
                        <td className='px-4 py-3 text-muted'>{book.unitsSold}</td>
                        <td className='px-4 py-3 text-right'>
                          <Link
                            href={`/books/${book.id}`}
                            className='rounded-lg px-2.5 py-1.5 font-semibold text-orange-dark transition hover:bg-orange-50'
                          >
                            View
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <p className='text-xs text-muted'>
            Books Aloskill publishes with you as the main author are added to your books above: you
            can edit them and you are paid for their sales. Drafts are visible only to you: open one
            and choose Submit for Review when it is ready. Pending books are visible only to you and
            administrators. They appear in the public store only after an administrator approves
            them.
          </p>
        </>
      )}
    </div>
  );
}
