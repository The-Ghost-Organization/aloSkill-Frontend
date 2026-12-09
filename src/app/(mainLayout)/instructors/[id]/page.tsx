import TrackView from "@/components/content/TrackView";
import { resolveCreatorSlug } from "@/lib/api/creator";
import { permanentRedirect } from "next/navigation";
import { BooksTab } from "./books";
import InstructorDetailsClient from "./InstructorDetailsClient";

export default async function InstructorDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // Instructor and author pages are now one creator page; old links move there for good.
  const slug = await resolveCreatorSlug({ userId: id });
  if (slug) permanentRedirect(`/creators/${slug}`);
  return (
    <>
      <TrackView entityType='PROFILE' entityId={id} />
      <InstructorDetailsClient booksTab={<BooksTab instructorId={id} />} />
    </>
  );
}
