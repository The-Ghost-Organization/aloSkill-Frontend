// components/InstructorCard.tsx - FIXED VERSION

import type { InstructorCardProps } from "@/types/instructor.types";
import { ArrowRight, Award, Share2, Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import userFallback from "../../../../public/images/userFallback.png";
function InstructorCard({
  instructor,
  isHovered,
  onHover,
  onLeave,
  animationDelay = 0,
}: InstructorCardProps) {
  const getBorderColor = () => {
    const colors = [
      "#3b82f6", // blue
      "#22c55e", // green
      "#a855f7", // purple
      "#f97316", // orange
      "#06b6d4", // cyan
      "#ec4899", // pink
      "#eab308", // yellow
      "#ef4444", // red
      "#8b5cf6", // violet
      "#14b8a6", // teal
    ];

    const hash = instructor.id.split("").reduce((acc, char) => {
      return char.charCodeAt(0) + ((acc << 5) - acc);
    }, 0);

    const index = Math.abs(hash) % colors.length;
    return colors[index];
  };

  return (
    <Link href={(instructor.slug ? `/creators/${instructor.slug}` : `/instructors/${instructor.id}`) as never}>
      <div
        className={`
         relative bg-white rounded-xl overflow-hidden
        border-4
        shadow-lg hover:shadow-2xl
        transition-all duration-300 hover:-translate-y-2
        ${isHovered ? "scale-105" : "scale-100"}
        animate-fade-in-card
      `}
        style={{
          animationDelay: `${animationDelay}ms`,
          borderColor: getBorderColor(),
        }}
        onMouseEnter={onHover}
        onMouseLeave={onLeave}
      >
        {/* Share Button */}
        <button
          className='absolute top-4 right-4 z-10 p-2.5 bg-orange text-white rounded-full hover:bg-orange-dark transition-all duration-300 shadow-lg hover:shadow-xl hover:scale-110'
          onClick={e => {
            e.preventDefault();
            // Share functionality
            if (navigator.share) {
              navigator.share({
                title: instructor.displayName,
                text: `Check out ${instructor.displayName} `,
                url: instructor.slug
                  ? `${window.location.origin}/creators/${instructor.slug}`
                  : window.location.href,
              });
            }
          }}
        >
          <Share2 className='w-5 h-5' />
        </button>

        {/* Instructor Image */}
        <div className='relative h-72 sm:h-80 overflow-hidden bg-gray-200'>
          <Image
            src={instructor.avatarUrl || userFallback}
            alt={instructor.displayName}
            fill
            sizes='(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw'
            className='object-cover'
          />

          {/* Hover Overlay with Stats */}
          <div
            className={`
            absolute inset-0 bg-linear-to-t from-[#074079]/95 via-[#074079]/80 to-transparent
            transition-opacity duration-300
            ${isHovered ? "opacity-100" : "opacity-0"}
          `}
          >
            <div className='absolute bottom-20 left-0 right-0 p-4 space-y-3'>
              <div className='flex items-center justify-between text-white'>
                <div className='flex items-center gap-2'>
                  <Award className='w-5 h-5' />
                  <span className='text-sm font-semibold'>
                    {instructor.totalCourses && instructor.totalCourses > 0
                      ? `${instructor.totalCourses} Courses`
                      : instructor.displayName || "Instructor"}
                  </span>
                </div>
                {instructor.ratingAverage && instructor.ratingAverage > 0 && (
                  <div className='flex items-center gap-1'>
                    <Star className='w-4 h-4 text-yellow-400 fill-yellow-400' />
                    <span className='text-sm font-semibold'>{instructor.ratingAverage}</span>
                  </div>
                )}
              </div>

              {/* Display students count */}
              <div className='text-white text-sm font-semibold'>
                {instructor.totalCourses > 0
                  ? `${instructor.totalCourses.toLocaleString()}+ Students`
                  : "New Instructor"}
              </div>

              {/* Skills tags */}
              {instructor.skills && instructor.skills.length > 0 && (
                <div className='flex flex-wrap gap-1 mt-2'>
                  {instructor.skills.slice(0, 3).map((skill, index) => (
                    <span
                      key={index}
                      className='px-2 py-0.5 bg-white/20 backdrop-blur-sm text-white text-xs rounded-full'
                    >
                      {skill}
                    </span>
                  ))}
                  {instructor.skills.length > 3 && (
                    <span className='px-2 py-0.5 bg-white/30 backdrop-blur-sm text-white text-xs rounded-full'>
                      +{instructor.skills.length - 3}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Instructor Info Card */}
        <div className='absolute bottom-4 left-4 right-4 bg-white rounded-lg p-2 shadow-lg'>
          <div className='flex items-center justify-between'>
            <div className='flex-1 min-w-0'>
              <h3 className='text-base font-bold text-navy mb-1 truncate'>
                {instructor.displayName}
              </h3>
              <p className='text-sm text-muted  truncate mb-1'>
                {instructor.headline || (instructor?.skills && instructor?.skills.join(", "))}
              </p>
              {instructor.specialties && instructor.specialties.length > 0 && (
                <div className='flex flex-wrap gap-1'>
                  {instructor.specialties.map(item => (
                    <span key={item} className='rounded bg-orange-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-orange-700'>
                      {item === "INSTRUCTOR" ? "Instructor" : item === "AUTHOR" ? "Author" : "Tools"}
                    </span>
                  ))}
                </div>
              )}

              {/* Status Badges */}
              {/* <div className='flex flex-wrap gap-1 mt-1'>
                {instructor.status === "approved" && (
                  <span className='inline-block px-2 py-0.5 bg-green-50 text-green-700 text-xs font-semibold rounded'>
                    ✓ Verified
                  </span>
                )}

                {instructor.featured && (
                  <span className='inline-block px-2 py-0.5 bg-yellow-50 text-yellow-700 text-xs font-semibold rounded'>
                    ⭐ Featured
                  </span>
                )}

                {instructor.category && (
                  <span className='inline-block px-2 py-0.5 bg-blue-50 text-navy text-xs font-semibold rounded'>
                    cat {instructor.category}
                  </span>
                )}
              </div> */}
            </div>

            <div className='flex items-center justify-center w-8 h-8 bg-purple-50 rounded-lg hover:bg-orange transition-colors duration-300 shrink-0 ml-2'>
              <ArrowRight className='w-4 h-4' />
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}

export default InstructorCard;
