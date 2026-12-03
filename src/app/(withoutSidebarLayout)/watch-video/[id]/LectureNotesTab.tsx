"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiClient } from "@/lib/api/client";
import { type LessonNote, formatClock } from "@/lib/learning/types";
import type { PrivateLesson } from "../../courses/allCourses.types";

/** The instructor's lecture notes plus the learner's own private notes. */
export default function LectureNotesTab({ content }: { content: PrivateLesson | null }) {
  const lessonId = content?.id;
  const [notes, setNotes] = useState<LessonNote[] | null>(null);
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!lessonId) return;
    const r = await apiClient.get<LessonNote[]>(`/learning/lessons/${lessonId}/notes`);
    if (r.success && r.data) setNotes(r.data);
    else setError(r.message ?? "Could not load your notes.");
  }, [lessonId]);
  useEffect(() => {
    setNotes(null);
    setError(null);
    void load();
  }, [load]);

  const add = async () => {
    if (!lessonId || !draft.trim()) return;
    setSaving(true);
    const r = await apiClient.post<LessonNote>(`/learning/lessons/${lessonId}/notes`, { content: draft.trim() });
    setSaving(false);
    if (r.success && r.data) {
      setNotes(prev => [...(prev ?? []), r.data as LessonNote]);
      setDraft("");
      setError(null);
    } else setError(r.message ?? "Could not save the note.");
  };

  const saveEdit = async () => {
    if (!editing?.text.trim()) return;
    const r = await apiClient.patch<LessonNote>(`/learning/notes/${editing.id}`, { content: editing.text.trim() });
    if (r.success && r.data) {
      setNotes(prev => prev?.map(n => (n.id === editing.id ? (r.data as LessonNote) : n)) ?? null);
      setEditing(null);
    } else setError(r.message ?? "Could not update the note.");
  };

  const remove = async (id: string) => {
    if (!window.confirm("Delete this note?")) return;
    const r = await apiClient.delete(`/learning/notes/${id}`);
    if (r.success) setNotes(prev => prev?.filter(n => n.id !== id) ?? null);
    else setError(r.message ?? "Could not delete the note.");
  };

  return (
    <div className='space-y-6'>
      <section>
        <h4 className='mb-2 text-lg font-semibold text-navy'>Lecture notes</h4>
        <p className='whitespace-pre-wrap text-gray-700'>
          {content?.notes ? content.notes : "The instructor has not added notes for this lecture."}
        </p>
      </section>

      <section>
        <h4 className='mb-1 text-lg font-semibold text-navy'>My notes</h4>
        <p className='mb-3 text-sm text-muted'>Only you can see these.</p>
        {error && <p className='mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700'>{error}</p>}
        <div className='space-y-3'>
          {notes === null && !error && <p className='text-sm text-muted'>Loading your notes…</p>}
          {notes?.length === 0 && <p className='text-sm text-muted'>No notes yet.</p>}
          {notes?.map(note => (
            <div key={note.id} className='rounded-lg border border-gray-200 p-3'>
              {editing?.id === note.id ? (
                <div className='space-y-2'>
                  <textarea
                    className='w-full resize-none rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500'
                    rows={3}
                    maxLength={5000}
                    value={editing.text}
                    onChange={e => setEditing({ ...editing, text: e.target.value })}
                  />
                  <div className='flex gap-2'>
                    <button type='button' onClick={() => void saveEdit()} className='rounded-lg bg-orange-500 px-3 py-1.5 text-sm font-semibold text-white'>
                      Save
                    </button>
                    <button type='button' onClick={() => setEditing(null)} className='rounded-lg border border-gray-300 px-3 py-1.5 text-sm'>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className='flex items-start justify-between gap-3'>
                  <div className='min-w-0'>
                    {note.positionSeconds !== null && (
                      <span className='mr-2 rounded bg-orange-50 px-1.5 py-0.5 font-mono text-xs text-orange-700'>
                        {formatClock(note.positionSeconds)}
                      </span>
                    )}
                    <span className='whitespace-pre-wrap text-sm text-gray-800'>{note.content}</span>
                  </div>
                  <div className='flex shrink-0 gap-1'>
                    <button
                      type='button'
                      aria-label='Edit note'
                      onClick={() => setEditing({ id: note.id, text: note.content })}
                      className='rounded p-1.5 text-gray-500 hover:bg-gray-100'
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type='button'
                      aria-label='Delete note'
                      onClick={() => void remove(note.id)}
                      className='rounded p-1.5 text-red-500 hover:bg-red-50'
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
        <div className='mt-4'>
          <textarea
            placeholder='Write a note for this lesson…'
            rows={3}
            maxLength={5000}
            value={draft}
            onChange={e => setDraft(e.target.value)}
            className='w-full resize-none rounded-lg border border-gray-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-orange-500'
          />
          <button
            type='button'
            disabled={!draft.trim() || saving || !lessonId}
            onClick={() => void add()}
            className='mt-2 rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-50'
          >
            {saving ? "Saving…" : "Save note"}
          </button>
        </div>
      </section>
    </div>
  );
}
