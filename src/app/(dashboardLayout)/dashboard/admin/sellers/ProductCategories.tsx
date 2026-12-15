"use client";

import { apiClient } from "@/lib/api/client";
import { Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

type Category = { id: string; name: string; slug: string; position: number; isActive: boolean; productCount: number };

const inputCls =
  "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-orange-500";

/** Admin list of product categories that sellers choose from and buyers filter by. */
export default function ProductCategories() {
  const [rows, setRows] = useState<Category[] | null>(null);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await apiClient.get<Category[]>("/product/admin/categories");
    if (r.success && r.data) setRows(r.data);
    else setMessage({ ok: false, text: r.message || "Categories could not be loaded." });
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function run(work: Promise<{ success: boolean; message?: string }>, done: string) {
    setBusy(true);
    const r = await work;
    setBusy(false);
    setMessage({ ok: r.success, text: r.success ? done : r.message || "Could not save." });
    if (r.success) await load();
    return r.success;
  }

  return (
    <section className='space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5'>
      <p className='text-sm text-slate-400'>
        Sellers pick one of these for each product, and buyers filter the shop by them. Renaming a category renames it on
        every product. Hiding one keeps its products on sale but stops new products from choosing it.
      </p>
      {message ? (
        <p className={`rounded-lg px-3 py-2 text-sm ${message.ok ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"}`}>
          {message.text}
        </p>
      ) : null}
      <form
        className='flex max-w-md gap-2'
        onSubmit={async e => {
          e.preventDefault();
          if (name.trim().length < 2) return;
          if (await run(apiClient.post("/product/admin/categories", { name: name.trim() }), "Category added.")) setName("");
        }}
      >
        <input className={inputCls} value={name} maxLength={80} onChange={e => setName(e.target.value)} placeholder='New category, e.g. Science kits' aria-label='New category name' />
        <button type='submit' disabled={busy} className='inline-flex items-center gap-1 rounded-lg bg-orange-500 px-4 text-sm font-semibold text-white disabled:opacity-50'>
          <Plus className='h-4 w-4' /> Add
        </button>
      </form>
      {!rows ? (
        <p className='text-sm text-slate-400'>Loading…</p>
      ) : (
        <table className='w-full text-left text-sm'>
          <thead className='text-xs uppercase text-slate-500'>
            <tr>
              <th className='py-2 font-medium'>Category</th>
              <th className='py-2 font-medium'>Products</th>
              <th className='py-2 font-medium'>Order</th>
              <th className='py-2 font-medium'>Shown</th>
              <th className='py-2' />
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.id} className='border-t border-slate-800'>
                <td className='py-2 pr-3'>
                  {editing?.id === row.id ? (
                    <input className={inputCls} value={editing.name} maxLength={80} onChange={e => setEditing({ id: row.id, name: e.target.value })} aria-label='Category name' />
                  ) : (
                    row.name
                  )}
                </td>
                <td className='py-2 pr-3 text-slate-400'>{row.productCount}</td>
                <td className='py-2 pr-3'>
                  <input
                    className={`${inputCls} w-20`}
                    type='number'
                    min='0'
                    defaultValue={row.position}
                    aria-label={`Order of ${row.name}`}
                    onBlur={e => {
                      const position = Number(e.target.value);
                      if (Number.isInteger(position) && position !== row.position)
                        void run(apiClient.patch(`/product/admin/categories/${row.id}`, { position }), "Order saved.");
                    }}
                  />
                </td>
                <td className='py-2 pr-3'>
                  <input
                    type='checkbox'
                    className='accent-orange-500'
                    checked={row.isActive}
                    aria-label={`Show ${row.name}`}
                    onChange={e =>
                      void run(
                        apiClient.patch(`/product/admin/categories/${row.id}`, { isActive: e.target.checked }),
                        e.target.checked ? "Category shown." : "Category hidden."
                      )
                    }
                  />
                </td>
                <td className='py-2 text-right'>
                  {editing?.id === row.id ? (
                    <span className='inline-flex gap-3'>
                      <button
                        type='button'
                        disabled={busy}
                        className='font-semibold text-orange-400'
                        onClick={async () => {
                          if (
                            await run(
                              apiClient.patch(`/product/admin/categories/${row.id}`, { name: editing.name.trim() }),
                              "Category renamed on every product."
                            )
                          )
                            setEditing(null);
                        }}
                      >
                        Save
                      </button>
                      <button type='button' className='text-slate-400' onClick={() => setEditing(null)}>
                        Cancel
                      </button>
                    </span>
                  ) : (
                    <button type='button' className='font-semibold text-slate-300 hover:text-white' onClick={() => setEditing({ id: row.id, name: row.name })}>
                      Rename
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
