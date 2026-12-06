import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { getAllCourses } from "@/lib/course/courseHelper.ts";
import AllCoursesClientPage from "./AllCoursesClientPage";

export const metadata = {
  title: "All Courses — AloSkill",
  description: "Browse AloSkill courses and learn from experienced instructors.",
};

// Render on every request. As a static page it was built (and re-built every
// minute) with whatever the API returned at that moment, so one failed fetch
// left an empty catalogue cached for everyone.
export const dynamic = "force-dynamic";

export default async function AllCoursesPage() {
  const session = await getServerSession(authOptions);
  const { ok, courses } = await getAllCourses(session?.accessToken ?? undefined);

  return (
    <main className='min-h-screen bg-white'>
      <AllCoursesClientPage initialCourses={courses} loadedOnServer={ok} />
    </main>
  );
}
