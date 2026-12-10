"use client";

import { ArrowLeft, Check, FolderTree, Pencil, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiClient } from "@/lib/api/client";
import { buttonClass, cardClass, inputClass, Notice } from "../../AdminUi";
import { SectionHeader } from "../../Components";

type CourseCategory = {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  courseCount: number;
  childCount: number;
};

/**
 * Admin → Courses → Categories. Top-level categories here are the options of
 * "Proposed Course Category" on the Become an Instructor form; top-level and
 * sub-categories are also what instructors pick when building a course.
 */
export default function CourseCategoriesPage() {
  const [rows, setRows] = useState<CourseCategory[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [newName, setNewName] = useState("");
  const [newParent, setNewParent] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editParent, setEditParent] = useState("");

  const load = useCallback(async () => {
    const response = await apiClient.get<CourseCategory[]>("/admin/course-categories");
    if (response.success && response.data) {
      setRows(response.data);
      setLoadError(null);
    } else {
      setLoadError(response.message ?? "Could not load categories.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const topLevel = useMemo(() => (rows ?? []).filter(row => !row.parentId), [rows]);
  const childrenOf = useCallback(
    (id: string) => (rows ?? []).filter(row => row.parentId === id),
    [rows]
  );

  const flash = (message: string) => {
    setError(null);
    setNotice(message);
  };

  const create = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const response = await apiClient.post<CourseCategory>("/admin/course-categories", {
      name: newName.trim(),
      parentId: newParent || null,
    });
    setBusy(false);
    if (!response.success) {
      setError(response.message ?? "Could not add the category.");
      return;
    }
    setNewName("");
    flash(
      newParent
        ? `Sub-category "${newName.trim()}" added.`
        : `"${newName.trim()}" added. It now appears on the Become an Instructor form.`
    );
    await load();
  };

  const startEdit = (row: CourseCategory) => {
    setEditingId(row.id);
    setEditName(row.name);
    setEditParent(row.parentId ?? "");
    setError(null);
    setNotice(null);
  };

  const saveEdit = async (row: CourseCategory) => {
    if (busy) return;
    setBusy(true);
    const response = await apiClient.patch(`/admin/course-categories/${row.id}`, {
      name: editName.trim(),
      parentId: editParent || null,
    });
    setBusy(false);
    if (!response.success) {
      setError(response.message ?? "Could not save the category.");
      return;
    }
    setEditingId(null);
    flash(`"${editName.trim()}" saved.`);
    await load();
  };

  const remove = async (row: CourseCategory) => {
    if (busy) return;
    if (!window.confirm(`Delete the category "${row.name}"? This cannot be undone.`)) return;
    setBusy(true);
    const response = await apiClient.delete(`/admin/course-categories/${row.id}`);
    setBusy(false);
    if (!response.success) {
      setError(response.message ?? "Could not delete the category.");
      return;
    }
    flash(`"${row.name}" deleted.`);
    await load();
  };

  const renderRow = (row: CourseCategory, isChild: boolean) => {
    const editing = editingId === row.id;
    const canDelete = row.courseCount === 0 && row.childCount === 0;
    return (
      <tr
        key={row.id}
        className='border-t border-slate-800'
      >
        <td className={`py-3 pr-3 ${isChild ? "pl-10" : "pl-4"}`}>
          {editing ? (
            <div className='flex flex-col gap-2 sm:flex-row'>
              <input
                aria-label='Category name'
                value={editName}
                maxLength={80}
                onChange={e => setEditName(e.target.value)}
                className={`${inputClass} w-full sm:max-w-xs`}
              />
              <select
                aria-label='Parent category'
                value={editParent}
                onChange={e => setEditParent(e.target.value)}
                disabled={row.childCount > 0}
                className={`${inputClass} w-full sm:max-w-[220px]`}
              >
                <option value=''>Top level (shown on instructor form)</option>
                {topLevel
                  .filter(parent => parent.id !== row.id)
                  .map(parent => (
                    <option
                      key={parent.id}
                      value={parent.id}
                    >
                      Under {parent.name}
                    </option>
                  ))}
              </select>
            </div>
          ) : (
            <div>
              <span
                className={`text-sm ${isChild ? "text-slate-300" : "font-semibold text-slate-100"}`}
              >
                {isChild && <span className='mr-1 text-slate-600'>└</span>}
                {row.name}
              </span>
              {!isChild && (
                <span className='ml-2 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-400'>
                  On instructor form
                </span>
              )}
            </div>
          )}
        </td>
        <td className='px-3 py-3 text-sm text-slate-400'>{row.courseCount}</td>
        <td className='px-3 py-3 text-sm text-slate-400'>{isChild ? "—" : row.childCount}</td>
        <td className='py-3 pl-3 pr-4'>
          <div className='flex justify-end gap-2'>
            {editing ? (
              <>
                <button
                  type='button'
                  onClick={() => void saveEdit(row)}
                  disabled={busy || editName.trim().length < 2}
                  className={buttonClass.success}
                >
                  <Check size={13} /> Save
                </button>
                <button
                  type='button'
                  onClick={() => setEditingId(null)}
                  className={buttonClass.ghost}
                >
                  <X size={13} /> Cancel
                </button>
              </>
            ) : (
              <>
                <button
                  type='button'
                  onClick={() => startEdit(row)}
                  className={buttonClass.ghost}
                >
                  <Pencil size={13} /> Edit
                </button>
                <button
                  type='button'
                  onClick={() => void remove(row)}
                  disabled={busy || !canDelete}
                  title={
                    canDelete
                      ? "Delete category"
                      : row.childCount > 0
                        ? "Delete or move its sub-categories first"
                        : "Courses use this category. Move them first, or rename it instead."
                  }
                  className={buttonClass.danger}
                >
                  <Trash2 size={13} /> Delete
                </button>
              </>
            )}
          </div>
        </td>
      </tr>
    );
  };

  return (
    <div className='animate-page-enter'>
      <SectionHeader
        title='Course Categories'
        sub='Top-level categories are the "Proposed Course Category" options on the Become an Instructor form. Instructors also pick from this list when they build a course.'
        action={
          <Link
            href='/dashboard/admin/courses'
            className={buttonClass.ghost}
          >
            <ArrowLeft size={13} /> Back to courses
          </Link>
        }
      />

      {notice && <Notice tone='success'>{notice}</Notice>}
      {error && <Notice tone='error'>{error}</Notice>}

      <form
        onSubmit={event => void create(event)}
        className={`${cardClass} mb-6 p-5`}
      >
        <h2 className='mb-3 flex items-center gap-2 text-sm font-bold text-slate-100'>
          <Plus
            size={15}
            className='text-orange-400'
          />{" "}
          Add a category
        </h2>
        <div className='flex flex-col gap-3 sm:flex-row'>
          <input
            aria-label='New category name'
            required
            minLength={2}
            maxLength={80}
            value={newName}
            onChange={e => setNewName(e.target.value)}
            placeholder='e.g. Web Development'
            className={`${inputClass} w-full sm:max-w-sm`}
          />
          <select
            aria-label='Parent category'
            value={newParent}
            onChange={e => setNewParent(e.target.value)}
            className={`${inputClass} w-full sm:max-w-[260px]`}
          >
            <option value=''>Top level (shown on instructor form)</option>
            {topLevel.map(parent => (
              <option
                key={parent.id}
                value={parent.id}
              >
                Sub-category of {parent.name}
              </option>
            ))}
          </select>
          <button
            type='submit'
            disabled={busy || newName.trim().length < 2}
            className={buttonClass.primary}
          >
            <Plus size={13} /> Add
          </button>
        </div>
      </form>

      <div className={`${cardClass} overflow-x-auto`}>
        <table className='w-full min-w-[640px] text-left'>
          <thead>
            <tr className='text-[11px] uppercase tracking-wider text-slate-500'>
              <th className='py-3 pl-4 pr-3 font-semibold'>
                <span className='inline-flex items-center gap-1.5'>
                  <FolderTree size={13} /> Category
                </span>
              </th>
              <th className='px-3 py-3 font-semibold'>Courses</th>
              <th className='px-3 py-3 font-semibold'>Sub-categories</th>
              <th className='py-3 pl-3 pr-4' />
            </tr>
          </thead>
          <tbody>
            {loadError ? (
              <MessageRow>{loadError}</MessageRow>
            ) : rows === null ? (
              <MessageRow>Loading categories…</MessageRow>
            ) : topLevel.length === 0 ? (
              <MessageRow>No categories yet. Add the first one above.</MessageRow>
            ) : (
              topLevel.flatMap(parent => [
                renderRow(parent, false),
                ...childrenOf(parent.id).map(child => renderRow(child, true)),
              ])
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function MessageRow({ children }: { children: React.ReactNode }) {
  return (
    <tr>
      <td
        colSpan={4}
        className='px-6 py-12 text-center text-sm text-slate-500'
      >
        {children}
      </td>
    </tr>
  );
}
