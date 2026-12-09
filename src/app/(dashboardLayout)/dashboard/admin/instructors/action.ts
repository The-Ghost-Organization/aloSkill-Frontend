"use server";

import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { apiClient } from "../../../../../lib/api/client";
import { authOptions } from "../../../../api/auth/[...nextauth]/route";

export type CreatorSpecialty = "INSTRUCTOR" | "AUTHOR" | "MAKER";
export type SpecialtyStatus = "PENDING" | "APPROVED" | "REJECTED";

export type AdminInstructor = {
  id: string;
  slug: string | null;
  specialties: { specialty: CreatorSpecialty; status: SpecialtyStatus }[];
  userId: string;
  displayName: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  rating: number | null;
  ratingCount: number;
  createdAt: string;
  courseCount: number;
  activeEnrollments: number;
  user: { email: string; status: "ACTIVE" | "INACTIVE" | "SUSPENDED" | "PENDING_VERIFICATION"; avatarUrl: string | null };
};

export type InstructorDetails = Omit<AdminInstructor, "rating" | "ratingCount" | "courseCount" | "activeEnrollments" | "specialties"> & {
  bio: string;
  expertise: string | null;
  website: string | null;
  adminNote: string | null;
  suspendReason: string | null;
  authorBookCount: number;
  headline: string | null;
  qualifications: string;
  experience: number;
  teaching: {
    proposedCourseCategory: string | null;
    courseLevel: string | null;
    courseType: string | null;
    prevTeachingApproach: string | null;
    language: string | null;
    demoVideo: string | null;
  };
  specialties: {
    specialty: CreatorSpecialty;
    status: SpecialtyStatus;
    answers: Record<string, unknown> | null;
    reviewNote: string | null;
    reviewedAt: string | null;
    createdAt: string;
  }[];
  stats: {
    courses: number;
    activeEnrollments: number;
    unitsSold: number;
    paidSales: number;
    views: number;
    reviewCount: number;
    rating: number | null;
    pendingPayout: number;
  };
  courses: {
    id: string; title: string; slug: string; status: string;
    views: number; activeEnrollments: number; unitsSold: number;
    paidSales: number; reviewCount: number; rating: number | null;
  }[];
};

const adminHeaders = async () => {
  const session = await getServerSession(authOptions);
  return { Authorization: `Bearer ${session?.accessToken}` };
};

export const getAdminInstructors = async () =>
  apiClient.get<AdminInstructor[]>("/user/admin/instructors", await adminHeaders());

export const getInstructorDetails = async (id: string) =>
  apiClient.get<InstructorDetails>(`/user/admin/instructors/${encodeURIComponent(id)}`, await adminHeaders());

export const updateInstructor = async (
  id: string,
  action: "APPROVE" | "REJECT" | "SUSPEND" | "REACTIVATE",
  note: string
) => {
  const result = await apiClient.patch(
    `/user/admin/instructors/${encodeURIComponent(id)}/action`,
    { action, note },
    await adminHeaders()
  );
  if (result.success) {
    revalidatePath("/dashboard/admin/instructors");
    revalidatePath("/dashboard/admin/approvals");
  }
  return result;
};

export const reviewSpecialty = async (
  profileId: string,
  specialty: CreatorSpecialty,
  action: "APPROVE" | "REJECT",
  note: string
) => {
  const result = await apiClient.patch(
    `/user/admin/instructors/${encodeURIComponent(profileId)}/specialties/${specialty}`,
    { action, note: note || undefined },
    await adminHeaders()
  );
  if (result.success) {
    revalidatePath("/dashboard/admin/instructors");
    revalidatePath("/dashboard/admin/approvals");
  }
  return result;
};
