/** Shapes returned by the /learning API. */
export type LessonNote = {
  id: string;
  content: string;
  positionSeconds: number | null;
  createdAt: string;
  updatedAt: string;
};

export type Person = { id: string; name: string; avatarUrl: string | null };

export type QuestionSummary = {
  id: string;
  lessonId: string;
  title: string | null;
  body: string | null;
  author: Person;
  isMine: boolean;
  replies: number;
  answered: boolean;
  createdAt: string;
  updatedAt: string;
  lesson?: { id: string; title: string };
  course?: { id: string; title: string };
};

export type Reply = {
  id: string;
  body: string | null;
  deleted: boolean;
  edited: boolean;
  createdAt: string;
  author: Person;
  isInstructor: boolean;
  isMine: boolean;
};

export type QuestionThread = Omit<QuestionSummary, "replies"> & {
  canModerate: boolean;
  /** Id of the comment holding the question text; deleting it removes the question. */
  rootCommentId: string | null;
  replies: Reply[];
  lesson: { id: string; title: string };
  course: { id: string; title: string };
};

export type Certificate = {
  id: string;
  code: string;
  url: string;
  issuedAt: string;
  revoked: boolean;
  revokedReason: string | null;
  studentName: string | null;
  courseTitle: string | null;
  instructorName: string | null;
  courseId?: string;
  thumbnailUrl?: string | null;
};

export type CourseProgress = {
  total: number;
  done: number;
  percent: number;
  complete: boolean;
  certificate: Certificate | null;
};

export const timeAgo = (iso: string): string => {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const units: [number, string][] = [
    [60 * 60 * 24 * 365, "year"],
    [60 * 60 * 24 * 30, "month"],
    [60 * 60 * 24 * 7, "week"],
    [60 * 60 * 24, "day"],
    [60 * 60, "hour"],
    [60, "minute"],
  ];
  for (const [size, name] of units) {
    if (seconds >= size) {
      const n = Math.floor(seconds / size);
      return `${n} ${name}${n === 1 ? "" : "s"} ago`;
    }
  }
  return "just now";
};

export const formatClock = (seconds: number): string => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
};
