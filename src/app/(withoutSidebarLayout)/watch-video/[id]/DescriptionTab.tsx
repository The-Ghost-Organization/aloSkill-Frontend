import type { PrivateLesson } from '../../courses/allCourses.types';

export default function DescriptionTab({content}: {content: PrivateLesson | null}) {
  return (
    <div className="prose max-w-none">
      <h3 className='text-navy font-semibold text-lg mb-3'>Lecture Description</h3>
      <p className="text-muted">{content?.description || 'No description available for this lecture.'}</p>
    </div>
  );
}
