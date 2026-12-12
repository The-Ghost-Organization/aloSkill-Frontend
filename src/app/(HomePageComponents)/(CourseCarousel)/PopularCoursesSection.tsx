import { Pencil } from "lucide-react";
import { getServerSession } from "next-auth";
import Link from "next/link";
import SectionHeader from "../../../components/sections/SectionHeader";
import { getAllCourses } from "../../../lib/course/courseHelper";
import { authOptions } from "../../api/auth/[...nextauth]/route";
import PopularCourseSlider from "./PopularCourseSlider";

export default async function PopularCoursesSection() {
  const session = await getServerSession(authOptions);
  const { ok, courses } = await getAllCourses(session?.accessToken ?? undefined);

  // No published courses: leave the section out of the homepage entirely.
  // (When the server could not reach the API, the slider decides in the browser.)
  if (ok && courses.length === 0) return null;

  return (
    <PopularCourseSlider
      courses={courses}
      loadedOnServer={ok}
      decoration={
        <div className='absolute top-16 right-16 opacity-10 pointer-events-none'>
          <Pencil className='w-32 h-32 text-orange-dark rotate-12' />
        </div>
      }
      header={
        <Link href={"/courses"}>
          <SectionHeader
            title='Aloskill Course Student'
            color_title='Can Join With Us.'
            showButton
            buttonText='View All Courses'
          />
        </Link>
      }
    />
  );
}
