import type { CourseType } from '../../app/(withoutSidebarLayout)/courses/allCourses.types';
import { apiClient } from '../api/client';
import { courseDraftStorage } from '../storage/courseDraftStorage';

export const PUBLIC_COURSES_ENDPOINT = "/course/public/allCourses";

/**
 * Published courses for the public catalogue. Pass the visitor's API access
 * token when calling from the server so the list marks their own enrollments;
 * in the browser apiClient adds it automatically. `ok` is false when the API
 * could not be reached, so callers can retry from the browser instead of
 * showing an empty catalogue.
 */
export const getAllCourses = async (
  accessToken?: string
): Promise<{ ok: boolean; courses: CourseType[] }> => {
  const response = await apiClient.get<CourseType[]>(
    PUBLIC_COURSES_ENDPOINT,
    accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined
  );
  if (!response.success) return { ok: false, courses: [] };
  return { ok: true, courses: Array.isArray(response.data) ? response.data : [] };
};

export const courseAddToCartHandler = (courseId: string) => {
  const getStorageData = courseDraftStorage.get<{ courseId: string; quantity: number }[]>() || [];
  if (getStorageData?.find(item => item.courseId === courseId)) return getStorageData;
  getStorageData?.push({ courseId, quantity: 1 });
  courseDraftStorage.save(getStorageData);
  return getStorageData;
};
