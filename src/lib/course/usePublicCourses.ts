"use client";

import { useEffect, useState } from "react";
import type { CourseType } from "../../app/(withoutSidebarLayout)/courses/allCourses.types";
import { getAllCourses } from "./courseHelper";

/**
 * Starts from the courses the server rendered. If the server could not reach
 * the API (`loadedOnServer` false), loads them once from the browser, which
 * talks to the public API URL directly.
 */
export function usePublicCourses(initialCourses: CourseType[], loadedOnServer: boolean) {
  const [courses, setCourses] = useState(initialCourses);
  const [loading, setLoading] = useState(!loadedOnServer);

  useEffect(() => {
    setCourses(initialCourses);
  }, [initialCourses]);

  useEffect(() => {
    if (loadedOnServer) return;
    let cancelled = false;
    setLoading(true);
    getAllCourses()
      .then(result => {
        if (!cancelled && result.ok) setCourses(result.courses);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadedOnServer]);

  return { courses, loading };
}
