"use client";

import { Archive, Eye, Home, Search } from "lucide-react";
import { useState } from "react";
import { Badge, ProgressBar, SectionHeader } from "../Components";
import { COURSES } from "../Data";

const statusV: Record<string, string> = {
  Approved: "green",
  Pending: "orange",
  Draft: "gray",
  Rejected: "red",
};

export default function CoursesPage() {
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");

  const filtered = COURSES.filter(c => {
    const m =
      c.title.toLowerCase().includes(search.toLowerCase()) ||
      c.instructor.toLowerCase().includes(search.toLowerCase());
    return m && (statusFilter === "all" || c.status.toLowerCase() === statusFilter);
  });

  const counts = {
    all: COURSES.length,
    approved: COURSES.filter(c => c.status === "Approved").length,
    pending: COURSES.filter(c => c.status === "Pending").length,
    draft: COURSES.filter(c => c.status === "Draft").length,
    rejected: COURSES.filter(c => c.status === "Rejected").length,
  };

  return (
    <div className='animate-page-enter'>
      <SectionHeader
        title='Course Management'
        sub='Manage the complete course catalogue, performance and publishing lifecycle'
        action={
          <Link
            href='/dashboard/admin/courses/create-course'
            className="inline-flex items-center gap-2 rounded-lg bg-linear-to-br from-orange-500 to-orange-600 px-4 py-2.5 font-sans text-sm font-semibold text-white transition hover:from-orange-400 hover:to-orange-500"
          >
            <Plus size={16} /> Add Course
          </Link>
        }
      />
      <CourseManagement />
    </div>
  );
}
