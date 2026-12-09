"use client";

import { apiClient } from "@/lib/api/client";
import type { Instructor } from "@/types/instructor.types";
import { useEffect, useState } from "react";

/** How long one fetched list is shared before the next mount refetches it. */
const CACHE_MS = 5 * 60 * 1000;

let cached: { at: number; promise: Promise<Instructor[]> } | null = null;

/**
 * Approved instructors and writers, best rated first.
 * Both sidebars use this on every page, so one request is shared between them.
 */
function loadCreators(): Promise<Instructor[]> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.promise;
  const promise = apiClient
    .get<Instructor[]>("/user/instructors/all")
    .then(response => (response.success && Array.isArray(response.data) ? response.data : []))
    .then(list =>
      [...list].sort(
        (a, b) =>
          (b.ratingAverage ?? 0) - (a.ratingAverage ?? 0) || (b.totalCourses ?? 0) - (a.totalCourses ?? 0),
      ),
    )
    .catch(() => {
      cached = null; // let the next mount retry
      return [] as Instructor[];
    });
  cached = { at: Date.now(), promise };
  return promise;
}

/** `null` while loading, then up to `limit` creators. */
export function usePublicCreators(limit: number): Instructor[] | null {
  const [creators, setCreators] = useState<Instructor[] | null>(null);
  useEffect(() => {
    let active = true;
    void loadCreators().then(list => {
      if (active) setCreators(list.slice(0, limit));
    });
    return () => {
      active = false;
    };
  }, [limit]);
  return creators;
}

/** Public page for a creator: the new slug page when there is one. */
export function creatorHref(creator: Pick<Instructor, "id" | "slug">): string {
  return creator.slug ? `/creators/${creator.slug}` : `/instructors/${creator.id}`;
}
