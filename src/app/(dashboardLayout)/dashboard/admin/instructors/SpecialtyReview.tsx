"use client";

import { useState, useTransition } from "react";
import { reviewSpecialty, type CreatorSpecialty, type InstructorDetails } from "./action";

const LABEL: Record<CreatorSpecialty, string> = { INSTRUCTOR: "Instructor (courses)", AUTHOR: "Author (books)", MAKER: "Maker (tools and products)" };
const STATUS_CLASS = { PENDING: "text-amber-400", APPROVED: "text-emerald-400", REJECTED: "text-red-400" } as const;

type Work = { title: string; publisher?: string | null; year?: number | null; link?: string | null };

const safeLink = (value: unknown) => (typeof value === "string" && /^https?:\/\//i.test(value) ? value : null);
const text = (value: unknown) => (typeof value === "string" ? value : "");

function Answers({ item, details }: { item: InstructorDetails["specialties"][number]; details: InstructorDetails }) {
  const answers = item.answers ?? {};
  if (item.specialty === "INSTRUCTOR") {
    const t = details.teaching;
    const demo = safeLink(t.demoVideo ?? answers["demoVideo"]);
    return (
      <dl className='grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-400'>
        <dt>Category</dt><dd className='text-slate-200'>{t.proposedCourseCategory ?? "—"}</dd>
        <dt>Level / type</dt><dd className='text-slate-200'>{[t.courseLevel, t.courseType].filter(Boolean).join(" · ") || "—"}</dd>
        <dt>Approach / language</dt><dd className='text-slate-200'>{[t.prevTeachingApproach, t.language].filter(Boolean).join(" · ") || "—"}</dd>
        <dt>Demo video</dt><dd>{demo ? <a href={demo} target='_blank' rel='noopener noreferrer' className='text-orange-400 underline'>Open</a> : "—"}</dd>
      </dl>
    );
  }
  if (item.specialty === "AUTHOR") {
    const genres = Array.isArray(answers["genres"]) ? (answers["genres"] as string[]) : [];
    const works = Array.isArray(answers["publishedWorks"]) ? (answers["publishedWorks"] as Work[]) : [];
    const sample = safeLink(answers["writingSample"]);
    return (
      <div className='space-y-2 text-xs text-slate-400'>
        {text(answers["penName"]) && <p>Pen name: <span className='text-slate-200'>{text(answers["penName"])}</span></p>}
        <p>Genres: <span className='text-slate-200'>{genres.join(", ") || "—"}</span></p>
        {works.length > 0 && (
          <ul className='list-disc space-y-0.5 pl-4'>
            {works.map((work, index) => {
              const link = safeLink(work.link);
              return (
                <li key={index} className='text-slate-200'>
                  {link ? <a href={link} target='_blank' rel='noopener noreferrer' className='underline'>{work.title}</a> : work.title}
                  <span className='text-slate-500'>{[work.publisher, work.year].filter(Boolean).length ? ` (${[work.publisher, work.year].filter(Boolean).join(", ")})` : ""}</span>
                </li>
              );
            })}
          </ul>
        )}
        {sample && <a href={sample} target='_blank' rel='noopener noreferrer' className='text-orange-400 underline'>Writing sample</a>}
      </div>
    );
  }
  const photos = Array.isArray(answers["samplePhotos"]) ? (answers["samplePhotos"] as string[]).map(safeLink).filter(Boolean) as string[] : [];
  return (
    <div className='space-y-2 text-xs text-slate-400'>
      <p className='whitespace-pre-wrap text-slate-200'>{text(answers["whatYouMake"]) || "—"}</p>
      <p>Category: <span className='text-slate-200'>{text(answers["category"]) || "—"}</span> · {answers["source"] === "RESELL" ? "Resells" : "Makes them"}</p>
      {photos.length > 0 && (
        <div className='flex gap-2'>
          {photos.map(url => (
            <a key={url} href={url} target='_blank' rel='noopener noreferrer'>
              {/* Admin-only preview of an uploaded sample; plain img avoids image-domain config. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt='Sample product' className='h-16 w-16 rounded object-cover' />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

export default function SpecialtyReview({ details, onChanged }: { details: InstructorDetails; onChanged: () => void }) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  if (!details.specialties.length) return null;

  const decide = (specialty: CreatorSpecialty, action: "APPROVE" | "REJECT") => {
    const note = (notes[specialty] ?? "").trim();
    if (action === "REJECT" && note.length < 5) {
      setError("Add a short note (5+ characters) so the creator knows why.");
      return;
    }
    setError("");
    startTransition(async () => {
      const result = await reviewSpecialty(details.id, specialty, action, note);
      if (!result.success) {
        setError(result.message || "Could not save the decision.");
        return;
      }
      onChanged();
    });
  };

  return (
    <section className='space-y-3'>
      <h3 className='text-sm font-semibold text-white'>What they create</h3>
      <p className='text-xs text-slate-500'>Approve each part on its own. Approving the first one opens the creator account.</p>
      {error && <p role='alert' className='rounded border border-red-500/30 bg-red-500/10 p-2 text-xs text-red-300'>{error}</p>}
      {details.specialties.map(item => (
        <div key={item.specialty} className='space-y-3 rounded-lg border border-slate-800 bg-slate-900 p-4'>
          <div className='flex items-center justify-between gap-2'>
            <p className='text-sm font-semibold text-slate-100'>{LABEL[item.specialty]}</p>
            <span className={`text-xs font-semibold ${STATUS_CLASS[item.status]}`}>{item.status}</span>
          </div>
          <Answers item={item} details={details} />
          {item.reviewNote && <p className='text-xs text-amber-400'>Note: {item.reviewNote}</p>}
          {item.status === "PENDING" && (
            <div className='space-y-2'>
              <label className='block text-xs text-slate-400'>
                Note to the creator (needed to reject)
                <input
                  value={notes[item.specialty] ?? ""}
                  onChange={event => setNotes(prev => ({ ...prev, [item.specialty]: event.target.value }))}
                  maxLength={500}
                  className='mt-1 w-full rounded border border-slate-700 bg-slate-950 p-2 text-sm text-white'
                />
              </label>
              <div className='flex gap-2'>
                <button disabled={pending} onClick={() => decide(item.specialty, "APPROVE")} className='rounded border border-emerald-500/40 px-3 py-1.5 text-xs font-semibold text-emerald-400 disabled:opacity-50'>Approve</button>
                <button disabled={pending} onClick={() => decide(item.specialty, "REJECT")} className='rounded border border-red-500/40 px-3 py-1.5 text-xs font-semibold text-red-400 disabled:opacity-50'>Reject</button>
              </div>
            </div>
          )}
        </div>
      ))}
    </section>
  );
}
