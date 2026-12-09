"use client";

import { PageHeading } from "@/components/shared/PageHeading.tsx";
import { apiClient } from "@/lib/api/client.ts";
import type { Instructor } from "@/types/instructor.types.ts";
import { Loader2, Users } from "lucide-react";
import { useEffect, useState } from "react";
import InstructorCard from "./InstructorCard";


export default function AllInstructorsPage() {
  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [filteredInstructors, setFilteredInstructors] = useState<Instructor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [specialty, setSpecialty] = useState<"" | "INSTRUCTOR" | "AUTHOR" | "MAKER">("");

  useEffect(() => {
    const fetchInstructors = async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await apiClient.get<Instructor[]>("/user/instructors/all");
        if (response.success && response.data) {
          setInstructors(response.data);
          setFilteredInstructors(response.data);
        } else {
          setError(response.message || "Failed to fetch instructors");
        }
      } catch (_err) {
        // console.error("Error fetching instructors:", err);
        setError("An unexpected error occurred");
      } finally {
        setLoading(false);
      }
    };

    fetchInstructors();
  }, []);

  useEffect(() => {
    let filtered = [...instructors];

    if (specialty) {
      filtered = filtered.filter(instructor => (instructor.specialties ?? ["INSTRUCTOR"]).includes(specialty));
    }

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(instructor => {
        const name = instructor.displayName?.toLowerCase() || "";
        const skills = instructor.skills?.join(" ").toLowerCase() || "";
        return name.includes(query) || skills.includes(query);
      });
    }

    setFilteredInstructors(filtered);
  }, [searchQuery, specialty, instructors]);

  // Reset filters
  const resetFilters = () => {
    setSearchQuery("");
    setSpecialty("");
  };

  // Loading State
  if (loading) {
    return (
      <div className='min-h-screen bg-linear-to-br from-orange-50 via-purple-50 to-blue-50 flex items-center justify-center'>
        <div className='text-center'>
          <Loader2 className='w-16 h-16 text-navy animate-spin mx-auto mb-4' />
          <p className='text-lg text-muted font-semibold'>Loading creators...</p>
        </div>
      </div>
    );
  }

  // Error State
  if (error) {
    return (
      <div className='min-h-screen bg-linear-to-br from-orange-50 via-purple-50 to-blue-50 flex items-center justify-center'>
        <div className='max-w-md mx-auto text-center p-8 bg-white rounded-2xl shadow-xl'>
          <div className='text-6xl mb-4'>⚠️</div>
          <h2 className='text-2xl font-bold text-red-600 mb-2'>Error Loading Instructors</h2>
          <p className='text-muted mb-6'>{error}</p>
          <button
            onClick={() => window.location.reload()}
            className='px-6 py-3 bg-[#074079] text-white rounded-lg hover:bg-[#053052] transition-colors font-semibold'
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className='min-h-screen bg-linear-to-br from-orange-50 via-purple-50 to-blue-50'>
      {/* Hero Section */}
      <section className='relative py-6 md:py-20 overflow-hidden'>
        <div className='absolute inset-0 bg-linear-to-r from-purple-100/50 to-pink-100/50'></div>

        <div className='relative max-w-7xl mx-auto px-4 text-center'>
          <PageHeading
            badge='Creators'
            title='Meet Our Creators'
            subtitle='Instructors, authors and makers sharing their courses, books and tools'
          />

          <div className='mb-6 flex flex-wrap justify-center gap-2' role='group' aria-label='Filter creators'>
            {[
              { key: "", label: "All" },
              { key: "INSTRUCTOR", label: "Instructors" },
              { key: "AUTHOR", label: "Authors" },
              { key: "MAKER", label: "Makers" },
            ].map(option => (
              <button
                key={option.key || "all"}
                type='button'
                aria-pressed={specialty === option.key}
                onClick={() => setSpecialty(option.key as typeof specialty)}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                  specialty === option.key ? "bg-[#074079] text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-orange-300"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          {/* Stats */}
          <div className=' flex justify-center gap-8 animate-fade-in'>
            <div className='text-center'>
              <div className='text-3xl font-bold text-navy'>{instructors.length}</div>
              <div className='text-sm text-muted'>Total Creators</div>
            </div>
            <div className='text-center'>
              <div className='text-3xl font-bold text-navy'>
                {instructors.reduce((sum, i) => sum + i.totalCourses, 0)}
              </div>
              <div className='text-sm text-muted'>Total Courses</div>
            </div>
            <div className='text-center'>
              <div className='text-3xl font-bold text-navy'>{filteredInstructors.length}</div>
              <div className='text-sm text-muted'>Showing</div>
            </div>
          </div>
        </div>
      </section>

      {/* Instructors Grid Section */}
      {filteredInstructors.length === 0 ? (
        <section className='max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16'>
          <div className='text-center py-16 bg-white rounded-2xl shadow-lg'>
            <Users className='w-16 h-16 text-muted mx-auto mb-4' />
            <h3 className='text-xl font-semibold text-navy mb-2'>No Creators Found</h3>
            <p className='text-muted mb-4'>
              {searchQuery || specialty
                ? "Try another search or filter"
                : "No creators available at the moment"}
            </p>
            {(searchQuery || specialty) && (
              <button
                onClick={resetFilters}
                className='px-6 py-3 bg-[#074079] text-white rounded-lg hover:bg-[#053052] transition-colors font-semibold'
              >
                Clear Search
              </button>
            )}
          </div>
        </section>
      ) : (
        <section className='py-12 md:py-16'>
          <div className='max-w-7xl mx-auto px-4 sm:px-6 lg:px-8'>
            <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 md:gap-8'>
              {filteredInstructors.map((instructor, index) => (
                <InstructorCard
                  key={instructor.id}
                  instructor={instructor}
                  isHovered={hoveredId === instructor.id}
                  onHover={() => setHoveredId(instructor.id)}
                  onLeave={() => setHoveredId(null)}
                  animationDelay={index * 100}
                />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
