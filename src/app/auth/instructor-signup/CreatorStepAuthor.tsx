"use client";

import { Plus, Trash2, X } from "lucide-react";
import { useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { ErrorMsg, FieldLabel, inputClass, isHttpUrl, StepHeader } from "./creatorFormUi.tsx";
import InstructorRegistrationFooterAction from "./InstructorRegistrationFooterAction.tsx";
import type { FormData, PublishedWork } from "./InstructorRegistrationForm.tsx";

const MAX_GENRES = 8;
const MAX_WORKS = 5;
const SUGGESTED_GENRES = ["Fiction", "Poetry", "Children", "Self-help", "Education", "Religion", "History", "Science", "Business", "Biography"];

type AuthorErrors = { genres?: string; writingSample?: string } & Partial<Record<`work-${number}`, string>>;

const emptyWork: PublishedWork = { title: "", publisher: "", year: "", link: "" };

const CreatorStepAuthor = ({
  currentStep,
  setCurrentStep,
  instructorData,
  setInstructorData,
}: {
  currentStep: number;
  setCurrentStep: Dispatch<SetStateAction<number>>;
  instructorData: FormData;
  setInstructorData: Dispatch<SetStateAction<FormData>>;
}) => {
  const author = instructorData.author;
  const [genreInput, setGenreInput] = useState("");
  const [errors, setErrors] = useState<AuthorErrors>({});

  const update = (patch: Partial<FormData["author"]>) =>
    setInstructorData(prev => ({ ...prev, author: { ...prev.author, ...patch } }));

  const addGenre = (value: string) => {
    const genre = value.trim();
    if (genre.length < 2) return;
    if (author.genres.some(item => item.toLowerCase() === genre.toLowerCase())) return;
    if (author.genres.length >= MAX_GENRES) {
      setErrors(prev => ({ ...prev, genres: `Pick up to ${MAX_GENRES} genres.` }));
      return;
    }
    update({ genres: [...author.genres, genre.slice(0, 40)] });
    setGenreInput("");
    setErrors(prev => ({ ...prev, genres: "" }));
  };

  const setWork = (index: number, patch: Partial<PublishedWork>) =>
    update({ publishedWorks: author.publishedWorks.map((work, i) => (i === index ? { ...work, ...patch } : work)) });

  const validate = () => {
    const next: AuthorErrors = {};
    if (author.genres.length === 0) next.genres = "Pick at least one genre.";
    if (author.writingSample && !isHttpUrl(author.writingSample)) next.writingSample = "Enter a full link starting with https://";
    author.publishedWorks.forEach((work, index) => {
      if (!work.title.trim()) next[`work-${index}`] = "Add the book title or remove this row.";
      else if (work.link && !isHttpUrl(work.link)) next[`work-${index}`] = "Enter a full link starting with https://";
      else if (work.year && !/^\d{4}$/.test(work.year)) next[`work-${index}`] = "Year must be 4 digits, e.g. 2021.";
    });
    setErrors(next);
    return Object.values(next).every(value => !value);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (validate()) setCurrentStep(currentStep + 1);
  };

  return (
    <form onSubmit={onSubmit} className='space-y-5'>
      <StepHeader title='Your writing' subtitle='Tell us what you write. Readers will see your books on your profile.' />

      <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
        <div className='min-w-0'>
          <FieldLabel htmlFor='penName'>Pen name</FieldLabel>
          <input
            id='penName'
            value={author.penName}
            onChange={event => update({ penName: event.target.value })}
            maxLength={60}
            placeholder='Leave empty to use your own name'
            className={inputClass(false)}
          />
        </div>
        <div className='min-w-0'>
          <FieldLabel htmlFor='writingSample'>Writing sample link</FieldLabel>
          <input
            id='writingSample'
            type='url'
            value={author.writingSample}
            onChange={event => update({ writingSample: event.target.value })}
            placeholder='https://… (blog, Google Drive, article)'
            className={inputClass(Boolean(errors.writingSample))}
          />
          <ErrorMsg msg={errors.writingSample} />
        </div>

        <div className='min-w-0 sm:col-span-2'>
          <FieldLabel htmlFor='genre' required>Genres</FieldLabel>
          <div className='flex gap-2'>
            <input
              id='genre'
              value={genreInput}
              onChange={event => setGenreInput(event.target.value)}
              onKeyDown={event => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addGenre(genreInput);
                }
              }}
              maxLength={40}
              placeholder='Type a genre and press Enter'
              className={inputClass(Boolean(errors.genres))}
            />
            <button
              type='button'
              onClick={() => addGenre(genreInput)}
              className='shrink-0 rounded bg-orange-500 px-3 text-white hover:bg-orange-600'
              aria-label='Add genre'
            >
              <Plus className='h-4 w-4' />
            </button>
          </div>
          <div className='mt-2 flex flex-wrap gap-1.5'>
            {author.genres.map(genre => (
              <span key={genre} className='inline-flex items-center gap-1 rounded-full bg-orange-100 px-2.5 py-1 text-xs font-medium text-orange-800'>
                {genre}
                <button
                  type='button'
                  onClick={() => update({ genres: author.genres.filter(item => item !== genre) })}
                  aria-label={`Remove ${genre}`}
                >
                  <X className='h-3 w-3' />
                </button>
              </span>
            ))}
            {SUGGESTED_GENRES.filter(item => !author.genres.includes(item)).slice(0, 6).map(genre => (
              <button
                key={genre}
                type='button'
                onClick={() => addGenre(genre)}
                className='rounded-full border border-dashed border-gray-300 px-2.5 py-1 text-xs text-gray-500 hover:border-orange-300 hover:text-orange-600'
              >
                + {genre}
              </button>
            ))}
          </div>
          <ErrorMsg msg={errors.genres} />
        </div>
      </div>

      <div className='space-y-3'>
        <div className='flex items-center justify-between'>
          <FieldLabel>Published works ({author.publishedWorks.length}/{MAX_WORKS})</FieldLabel>
          {author.publishedWorks.length < MAX_WORKS && (
            <button
              type='button'
              onClick={() => update({ publishedWorks: [...author.publishedWorks, { ...emptyWork }] })}
              className='inline-flex items-center gap-1 text-xs font-semibold text-orange-600 hover:text-orange-700'
            >
              <Plus className='h-3.5 w-3.5' /> Add a book
            </button>
          )}
        </div>
        {author.publishedWorks.length === 0 && (
          <p className='rounded-lg border border-dashed border-gray-200 bg-gray-50 px-3 py-3 text-xs text-gray-500'>
            New writers are welcome. Add books you have already published, if any.
          </p>
        )}
        {author.publishedWorks.map((work, index) => (
          <div key={index} className='rounded-lg border border-gray-200 p-3'>
            <div className='grid grid-cols-1 gap-2 sm:grid-cols-[2fr_1.4fr_0.8fr_auto]'>
              <input
                aria-label='Book title'
                value={work.title}
                onChange={event => setWork(index, { title: event.target.value })}
                maxLength={150}
                placeholder='Book title'
                className={inputClass(Boolean(errors[`work-${index}`]))}
              />
              <input
                aria-label='Publisher'
                value={work.publisher}
                onChange={event => setWork(index, { publisher: event.target.value })}
                maxLength={100}
                placeholder='Publisher'
                className={inputClass(false)}
              />
              <input
                aria-label='Year'
                inputMode='numeric'
                value={work.year}
                onChange={event => setWork(index, { year: event.target.value.replace(/\D/g, "").slice(0, 4) })}
                placeholder='Year'
                className={inputClass(false)}
              />
              <button
                type='button'
                onClick={() => update({ publishedWorks: author.publishedWorks.filter((_, i) => i !== index) })}
                className='flex items-center justify-center rounded px-2 text-gray-400 hover:bg-red-50 hover:text-red-500'
                aria-label='Remove this book'
              >
                <Trash2 className='h-4 w-4' />
              </button>
            </div>
            <input
              aria-label='Link or ISBN page'
              type='url'
              value={work.link}
              onChange={event => setWork(index, { link: event.target.value })}
              placeholder='Link to the book (optional), https://…'
              className={`${inputClass(false)} mt-2`}
            />
            <ErrorMsg msg={errors[`work-${index}`]} />
          </div>
        ))}
      </div>

      <InstructorRegistrationFooterAction
        isSubmitting={false}
        currentStep={currentStep}
        handlePrevious={() => setCurrentStep(currentStep - 1)}
      />
    </form>
  );
};

export default CreatorStepAuthor;
