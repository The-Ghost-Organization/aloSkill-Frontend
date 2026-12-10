"use client";

import { apiClient } from "@/lib/api/client";
import { IMAGE_PRESETS, compressImage, type ImageSize } from "@/lib/images/compressImage";
import { ExternalLink, ImagePlus, Loader2, Plus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";

type Specialty = "INSTRUCTOR" | "AUTHOR" | "MAKER";
type CreatorSettings = {
  id: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  slug: string | null;
  headline: string | null;
  coverImageUrl: string | null;
  displayName: string;
  canChangeSlug: boolean;
  specialties: { specialty: Specialty; status: "PENDING" | "APPROVED" | "REJECTED"; reviewNote: string | null }[];
};

const LABEL: Record<Specialty, string> = { INSTRUCTOR: "Courses", AUTHOR: "Books", MAKER: "Tools and products" };
const STATUS: Record<string, { text: string; className: string }> = {
  APPROVED: { text: "Approved", className: "bg-emerald-50 text-emerald-700" },
  PENDING: { text: "Under review", className: "bg-amber-50 text-amber-700" },
  REJECTED: { text: "Not approved", className: "bg-red-50 text-red-700" },
};
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const field =
  "w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-800 outline-none transition focus:border-orange-400 focus:bg-white focus:ring-2 focus:ring-orange-100";

async function uploadImage(file: File, folder: string, size: ImageSize = IMAGE_PRESETS.photo) {
  const body = new FormData();
  body.append("file", await compressImage(file, size));
  const response = await apiClient.postFormData<string>(
    `/course/instructor-file-upload?folder=${encodeURIComponent(folder)}`,
    body
  );
  if (!response.success || !response.data) throw new Error(response.message || "Image upload failed.");
  return response.data;
}

function AddSpecialtyForm({ specialty, email, onDone }: { specialty: Specialty; email: string; onDone: (data: CreatorSettings) => void }) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (key: string, value: string) => setValues(prev => ({ ...prev, [key]: value }));
  const v = (key: string) => values[key] ?? "";

  const addPhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      const url = await uploadImage(file, `${email}/products`);
      setPhotos(prev => [...prev, url].slice(0, 3));
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    const body =
      specialty === "INSTRUCTOR"
        ? {
            specialty,
            proposedCourseCategory: v("category"),
            courseLevel: v("level"),
            courseType: v("type"),
            prevTeachingApproach: v("approach"),
            language: v("language"),
            demoVideo: v("demo") || undefined,
          }
        : specialty === "AUTHOR"
          ? {
              specialty,
              author: {
                genres: v("genres").split(",").map(item => item.trim()).filter(item => item.length >= 2).slice(0, 8),
                publishedWorks: [],
                writingSample: v("sample") || undefined,
              },
            }
          : {
              specialty,
              maker: { whatYouMake: v("what"), category: v("category"), samplePhotos: photos, source: v("source") || "OWN" },
            };
    setBusy(true);
    const response = await apiClient.post<CreatorSettings>("/creator/me/specialties", body);
    setBusy(false);
    if (!response.success || !response.data) {
      setError(response.message || "Please check the fields and try again.");
      return;
    }
    onDone(response.data);
  };

  const select = (key: string, label: string, options: [string, string][]) => (
    <label className='block'>
      <span className='mb-1 block text-xs font-semibold text-gray-600'>{label}</span>
      <select required className={field} value={v(key)} onChange={event => set(key, event.target.value)}>
        <option value=''>Choose…</option>
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <form onSubmit={submit} className='mt-3 space-y-3 rounded-lg border border-orange-100 bg-orange-50/40 p-4'>
      {specialty === "INSTRUCTOR" && (
        <div className='grid gap-3 sm:grid-cols-2'>
          <label className='block sm:col-span-2'>
            <span className='mb-1 block text-xs font-semibold text-gray-600'>Course category</span>
            <input required minLength={2} maxLength={60} className={field} value={v("category")} onChange={event => set("category", event.target.value)} />
          </label>
          {select("level", "Level", [["BEGINNER", "Beginner"], ["INTERMEDIATE", "Intermediate"], ["ADVANCED", "Advanced"], ["EXPERT", "Expert"]])}
          {select("type", "Course type", [["PRE_RECORDED", "Pre-recorded"], ["LIVE", "Live"], ["HYBRID", "Hybrid"], ["SELF_STUDY", "Self study"]])}
          {select("approach", "Teaching approach", [["VIDEO", "Video"], ["INTERACTIVE", "Interactive"], ["LIVE", "Live"], ["PROJECT_BASED", "Project based"]])}
          {select("language", "Teaching language", [["BANGLA", "Bangla"], ["ENGLISH", "English"]])}
          <label className='block sm:col-span-2'>
            <span className='mb-1 block text-xs font-semibold text-gray-600'>Demo video link (optional)</span>
            <input type='url' className={field} value={v("demo")} onChange={event => set("demo", event.target.value)} placeholder='https://…' />
          </label>
        </div>
      )}
      {specialty === "AUTHOR" && (
        <div className='grid gap-3 sm:grid-cols-2'>
          <label className='block'>
            <span className='mb-1 block text-xs font-semibold text-gray-600'>Genres, separated by commas</span>
            <input required className={field} value={v("genres")} onChange={event => set("genres", event.target.value)} placeholder='Fiction, Poetry' />
          </label>
          <label className='block'>
            <span className='mb-1 block text-xs font-semibold text-gray-600'>Writing sample link (optional)</span>
            <input type='url' className={field} value={v("sample")} onChange={event => set("sample", event.target.value)} placeholder='https://…' />
          </label>
        </div>
      )}
      {specialty === "MAKER" && (
        <div className='grid gap-3 sm:grid-cols-2'>
          <label className='block sm:col-span-2'>
            <span className='mb-1 block text-xs font-semibold text-gray-600'>What do you make or sell?</span>
            <textarea required minLength={10} maxLength={500} rows={2} className={field} value={v("what")} onChange={event => set("what", event.target.value)} />
          </label>
          <label className='block'>
            <span className='mb-1 block text-xs font-semibold text-gray-600'>Category</span>
            <input required minLength={2} maxLength={60} className={field} value={v("category")} onChange={event => set("category", event.target.value)} />
          </label>
          {select("source", "Who makes them?", [["OWN", "I make them"], ["RESELL", "I resell them"]])}
          <div className='flex flex-wrap gap-2 sm:col-span-2'>
            {photos.map(url => (
              <div key={url} className='relative h-16 w-16 overflow-hidden rounded'>
                <Image src={url} alt='Sample' fill sizes='64px' className='object-cover' />
              </div>
            ))}
            {photos.length < 3 && (
              <label className='flex h-16 w-16 cursor-pointer items-center justify-center rounded border-2 border-dashed border-gray-300 text-gray-400 hover:border-orange-300'>
                <ImagePlus className='h-5 w-5' aria-hidden='true' />
                <span className='sr-only'>Add sample photo</span>
                <input type='file' accept='image/*' className='sr-only' onChange={addPhoto} />
              </label>
            )}
          </div>
        </div>
      )}
      {error && <p className='text-sm text-red-600' role='alert'>{error}</p>}
      <button type='submit' disabled={busy} className='inline-flex items-center gap-2 rounded-lg bg-orange px-4 py-2 text-sm font-semibold text-white disabled:opacity-60'>
        {busy && <Loader2 className='h-4 w-4 animate-spin' />} Send for review
      </button>
    </form>
  );
}

export default function CreatorProfileSettings({ email }: { email: string }) {
  const [data, setData] = useState<CreatorSettings | null>(null);
  const [headline, setHeadline] = useState("");
  const [slug, setSlug] = useState("");
  const [cover, setCover] = useState<string | null>(null);
  const [slugNote, setSlugNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [adding, setAdding] = useState<Specialty | null>(null);

  const apply = (next: CreatorSettings) => {
    setData(next);
    setHeadline(next.headline ?? "");
    setSlug(next.slug ?? "");
    setCover(next.coverImageUrl);
  };

  useEffect(() => {
    void apiClient.get<CreatorSettings>("/creator/me").then(response => {
      if (response.success && response.data) apply(response.data);
    });
  }, []);

  // Live availability check for a new profile URL.
  useEffect(() => {
    if (!data || slug === data.slug) {
      setSlugNote("");
      return;
    }
    if (slug.length < 3 || !SLUG_PATTERN.test(slug)) {
      setSlugNote("Use 3 to 40 lowercase English letters, numbers and single hyphens.");
      return;
    }
    const timer = setTimeout(async () => {
      const response = await apiClient.get<{ available: boolean; reason: string | null }>(
        `/creator/slug-available?slug=${encodeURIComponent(slug)}`
      );
      setSlugNote(response.data?.available ? "Available" : (response.data?.reason ?? ""));
    }, 400);
    return () => clearTimeout(timer);
  }, [slug, data]);

  if (!data) return null;

  const changeCover = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      setSaving(true);
      setCover(await uploadImage(file, `${email}/profile`, IMAGE_PRESETS.banner));
    } catch (uploadError) {
      setNotice({ ok: false, text: uploadError instanceof Error ? uploadError.message : "Upload failed." });
    } finally {
      setSaving(false);
    }
  };

  const save = async () => {
    setSaving(true);
    setNotice(null);
    const response = await apiClient.patch<CreatorSettings>("/creator/me/profile", {
      headline: headline.trim() || null,
      coverImageUrl: cover,
      ...(slug && slug !== data.slug ? { slug } : {}),
    });
    setSaving(false);
    if (!response.success || !response.data) {
      setNotice({ ok: false, text: response.message || "Could not save." });
      return;
    }
    apply(response.data);
    setNotice({ ok: true, text: "Public profile saved." });
  };

  const have = new Map(data.specialties.map(item => [item.specialty, item]));
  const canAdd = (["INSTRUCTOR", "AUTHOR", "MAKER"] as Specialty[]).filter(item => !have.has(item) || have.get(item)?.status === "REJECTED");

  return (
    <section className='rounded-xl bg-white p-4 sm:p-5'>
      <div className='mb-4 flex flex-wrap items-start justify-between gap-3'>
        <div>
          <h2 className='font-semibold text-gray-900'>Public creator page</h2>
          <p className='mt-1 text-xs text-gray-500'>One page shows your courses, books and tools together.</p>
        </div>
        {data.slug && data.status === "APPROVED" && (
          <Link href={`/creators/${data.slug}` as never} target='_blank' className='inline-flex items-center gap-1.5 text-sm font-semibold text-orange-600 hover:underline'>
            View my page <ExternalLink className='h-3.5 w-3.5' aria-hidden='true' />
          </Link>
        )}
      </div>

      {notice && (
        <p className={`mb-4 rounded-lg px-3 py-2 text-sm ${notice.ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`} role='status'>
          {notice.text}
        </p>
      )}

      <div className='grid gap-4 md:grid-cols-2'>
        <label className='block md:col-span-2'>
          <span className='mb-1.5 block text-xs font-semibold text-gray-600'>Headline</span>
          <input className={field} maxLength={120} value={headline} onChange={event => setHeadline(event.target.value)} placeholder='e.g. Data science teacher and author' />
        </label>
        <label className='block md:col-span-2'>
          <span className='mb-1.5 block text-xs font-semibold text-gray-600'>Profile URL</span>
          <div className='flex items-center overflow-hidden rounded-lg border border-gray-200 bg-gray-50 text-sm'>
            <span className='shrink-0 bg-gray-100 px-3 py-2.5 text-gray-500'>aloskill.com/creators/</span>
            <input
              className='min-w-0 flex-1 bg-transparent px-2 py-2.5 outline-none disabled:text-gray-400'
              value={slug}
              disabled={!data.canChangeSlug}
              onChange={event => setSlug(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40))}
            />
          </div>
          <span className={`mt-1 block text-xs ${slugNote === "Available" ? "text-emerald-600" : slugNote ? "text-red-500" : "text-gray-400"}`} aria-live='polite'>
            {slugNote ||
              (data.canChangeSlug
                ? "You can change it once every 30 days. Old links keep working."
                : "You changed your URL recently. You can change it again 30 days after the last change.")}
          </span>
        </label>
        <div className='md:col-span-2'>
          <span className='mb-1.5 block text-xs font-semibold text-gray-600'>Cover image</span>
          <div className='relative flex h-28 items-center justify-center overflow-hidden rounded-lg border border-dashed border-gray-300 bg-gradient-to-br from-orange-50 to-blue-50'>
            {cover && <Image src={cover} alt='' fill sizes='800px' className='object-cover' />}
            <label className='relative z-10 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-white/90 px-3 py-2 text-xs font-semibold text-gray-700 shadow'>
              <ImagePlus className='h-4 w-4' aria-hidden='true' /> {cover ? "Change cover" : "Upload cover"}
              <input type='file' accept='image/*' className='sr-only' onChange={changeCover} />
            </label>
            {cover && (
              <button type='button' onClick={() => setCover(null)} className='absolute right-2 top-2 z-10 rounded bg-white/90 px-2 py-1 text-xs text-gray-600'>
                Remove
              </button>
            )}
          </div>
          <p className='mt-1 text-xs text-gray-400'>A wide image works best, about 1600 × 400 pixels.</p>
        </div>
      </div>

      <div className='mt-4 flex justify-end'>
        <button
          type='button'
          onClick={save}
          disabled={saving || (slug !== data.slug && slugNote !== "Available")}
          className='inline-flex items-center gap-2 rounded-lg bg-orange px-4 py-2 text-sm font-semibold text-white disabled:opacity-60'
        >
          {saving && <Loader2 className='h-4 w-4 animate-spin' />} Save public page
        </button>
      </div>

      <div className='mt-6 border-t border-gray-100 pt-5'>
        <h3 className='text-sm font-semibold text-gray-900'>What you create</h3>
        <ul className='mt-3 flex flex-wrap gap-2'>
          {data.specialties.map(item => (
            <li key={item.specialty} className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS[item.status]?.className}`} title={item.reviewNote ?? undefined}>
              {LABEL[item.specialty]} · {STATUS[item.status]?.text}
            </li>
          ))}
        </ul>
        {data.specialties.some(item => item.status === "REJECTED" && item.reviewNote) && (
          <p className='mt-2 text-xs text-gray-500'>
            Admin note: {data.specialties.find(item => item.status === "REJECTED" && item.reviewNote)?.reviewNote}
          </p>
        )}
        {canAdd.length > 0 && data.status !== "REJECTED" && (
          <div className='mt-4'>
            <div className='flex flex-wrap gap-2'>
              {canAdd.map(item => (
                <button
                  key={item}
                  type='button'
                  aria-expanded={adding === item}
                  onClick={() => setAdding(adding === item ? null : item)}
                  className='inline-flex items-center gap-1.5 rounded-lg border border-orange-200 px-3 py-1.5 text-xs font-semibold text-orange-700 hover:bg-orange-50'
                >
                  <Plus className='h-3.5 w-3.5' aria-hidden='true' /> Also create {LABEL[item].toLowerCase()}
                </button>
              ))}
            </div>
            {adding && (
              <AddSpecialtyForm
                key={adding}
                specialty={adding}
                email={email}
                onDone={next => {
                  apply(next);
                  setAdding(null);
                  setNotice({ ok: true, text: "Sent for review. We will let you know when it is approved." });
                }}
              />
            )}
          </div>
        )}
      </div>
    </section>
  );
}
