"use client";

import { UserPlus, X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { apiClient } from "@/lib/api/client";

export type AuthorOption = { id: string; name: string; slug: string };

export const MAX_CO_AUTHORS = 10;

/**
 * Picks a book's additional authors from the existing author profiles.
 * Order matters: authors are shown on the book page in the order added.
 */
export default function CoAuthorPicker({
  value,
  onChange,
  mainAuthorId,
  inputClassName,
  error,
}: {
  value: AuthorOption[];
  onChange: (next: AuthorOption[]) => void;
  /** The main author, left out of the results so they can't be added twice. */
  mainAuthorId?: string;
  inputClassName: string;
  error?: string;
}) {
  const listId = useId();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<AuthorOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState("");

  useEffect(() => {
    if (!open) return;
    let active = true;
    const timeout = window.setTimeout(async () => {
      setLoading(true);
      setSearchError("");
      try {
        const response = await apiClient.get<AuthorOption[]>(
          `/book/authors?search=${encodeURIComponent(search.trim())}`
        );
        if (!active) return;
        if (!response.success || !response.data) throw new Error("search failed");
        setResults(response.data);
      } catch {
        if (active) {
          setResults([]);
          setSearchError("Unable to search authors. Please try again.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [search, open]);

  const chosen = new Set(value.map(author => author.id));
  const available = results.filter(author => !chosen.has(author.id) && author.id !== mainAuthorId);
  const full = value.length >= MAX_CO_AUTHORS;

  const add = (author: AuthorOption) => {
    if (full || chosen.has(author.id)) return;
    onChange([...value, author]);
    setSearch("");
  };

  return (
    <div>
      {value.length > 0 && (
        <ul
          className='mb-2 flex flex-wrap gap-2'
          aria-label='Additional authors'
        >
          {value.map((author, index) => (
            <li
              key={author.id}
              className='inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 py-1 pl-3 pr-1 text-xs text-text'
            >
              <span className='text-soft'>{index + 1}.</span>
              {author.name}
              <button
                type='button'
                onClick={() => onChange(value.filter(item => item.id !== author.id))}
                aria-label={`Remove ${author.name}`}
                className='rounded-full p-1 text-soft transition-colors hover:bg-red-500/20 hover:text-red-400'
              >
                <X size={12} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className='relative'>
        <input
          type='text'
          role='combobox'
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete='list'
          autoComplete='off'
          disabled={full}
          value={search}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          onChange={event => {
            setSearch(event.target.value);
            setOpen(true);
          }}
          onKeyDown={event => {
            if (event.key === "Escape") setOpen(false);
            if (event.key === "Enter") {
              event.preventDefault();
              if (open && available[0]) add(available[0]);
            }
          }}
          className={`${inputClassName} pl-10 disabled:opacity-60`}
          placeholder={
            full ? `Up to ${MAX_CO_AUTHORS} additional authors` : "Search and add another author"
          }
        />
        <UserPlus
          size={16}
          className='absolute left-3.5 top-3.5 text-soft'
          aria-hidden='true'
        />
        {open && !full && (
          <div
            id={listId}
            role='listbox'
            className='absolute z-50 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-lg'
          >
            {loading ? (
              <p className='p-3 text-sm text-gray-500'>Searching authors…</p>
            ) : searchError ? (
              <p className='p-3 text-sm text-red-600'>{searchError}</p>
            ) : available.length ? (
              available.map(author => (
                <button
                  key={author.id}
                  type='button'
                  role='option'
                  aria-selected={false}
                  className='block w-full px-3 py-2 text-left text-sm text-gray-800 hover:bg-gray-100 focus:bg-gray-100'
                  onMouseDown={event => event.preventDefault()}
                  onClick={() => add(author)}
                >
                  {author.name}
                </button>
              ))
            ) : (
              <p className='p-3 text-sm text-gray-500'>No more authors found.</p>
            )}
          </div>
        )}
      </div>
      {error && <p className='mt-1.5 text-xs text-red-400'>{error}</p>}
    </div>
  );
}
