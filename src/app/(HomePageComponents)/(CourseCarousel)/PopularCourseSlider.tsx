"use client";

import Slider from "@/components/slider/Slider";
import { useEffect, useState, type ReactNode } from "react";
import type { CourseType } from "../../(withoutSidebarLayout)/courses/allCourses.types";
import CourseCard from "../../(withoutSidebarLayout)/courses/CourseCard";
import { courseAddToCartHandler } from "../../../lib/course/courseHelper";
import { usePublicCourses } from "../../../lib/course/usePublicCourses";
import { courseDraftStorage } from "../../../lib/storage/courseDraftStorage";
import { useSessionContext } from "../../contexts/SessionContext";

export default function PopularCourseSlider({
  courses: initialCourses,
  loadedOnServer,
  header,
  decoration,
}: {
  courses: CourseType[];
  loadedOnServer: boolean;
  header: ReactNode;
  decoration?: ReactNode;
}) {
  const { courses, loading } = usePublicCourses(initialCourses, loadedOnServer);
  const [cartItems, setCartItems] = useState<{ courseId: string; quantity: number }[]>([]);
  const [wishlistItems] = useState<Set<string>>(new Set());
  const { setCartUpdate } = useSessionContext();

  useEffect(() => {
    const storedCartItems =
      courseDraftStorage.get<{ courseId: string; quantity: number }[]>() || [];
    setCartItems(storedCartItems);
  }, []);

  const handleAddToCart = (courseId: string) => {
    const updatedCart = courseAddToCartHandler(courseId);
    setCartItems(updatedCart);
    setCartUpdate?.(prev => !prev);
  };

  const courseSlides = courses.map(course => (
    <CourseCard
      key={course.id}
      course={course}
      onAddToCart={handleAddToCart}
      isInCart={cartItems.some(item => item.courseId === course.id)}
      isInWishlist={wishlistItems.has(course.id)}
    />
  ));

  // Render nothing while the browser fallback is loading, and nothing at all
  // when there are no courses (or they could not be loaded), so the homepage
  // never shows an empty or half-built courses section.
  if (loading || courses.length === 0) return null;

  return (
    <section className='py-16 md:py-24 bg-linear-to-b from-white to-gray-50 relative'>
      {decoration}
      <div className='max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10'>
        {header}
        <Slider
          slides={courseSlides}
          visibleCount={2}
          breakpoints={{
            640: { visibleCount: 1 },
            768: { visibleCount: 2 },
            1440: { visibleCount: 3 },
          }}
          autoplay={true}
          loop
          autoplayInterval={3000}
          showArrows
          showDots
          gap={16}
        />
      </div>
    </section>
  );
}
