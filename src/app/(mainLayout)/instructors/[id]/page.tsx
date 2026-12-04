import TrackView from "@/components/content/TrackView";
import { BooksTab } from "./books";
import InstructorDetailsClient from "./InstructorDetailsClient";

export default async function InstructorDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <>
      <TrackView entityType='PROFILE' entityId={id} />
      <InstructorDetailsClient booksTab={<BooksTab instructorId={id} />} />
    </>
  );
}
