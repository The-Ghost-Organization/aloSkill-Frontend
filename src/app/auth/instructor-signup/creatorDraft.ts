import type { FormData } from "./InstructorRegistrationForm.tsx";

const DRAFT_KEY = "aloskill:creator-application:v1";

/** The application is long, so answers are kept in this browser until it is sent. Never the password. */
/**
 * Whether sign-up asks for book and product details. Turned off to keep registration short:
 * creators add their books, tools and products from the dashboard and they show on their page.
 * Switch back on to bring the Books and Tools steps back.
 */
export const ASK_AT_SIGNUP: Record<"AUTHOR" | "MAKER", boolean> = { AUTHOR: false, MAKER: false };

export const saveCreatorDraft = (data: FormData, step: number) => {
  try {
    const { password: _password, ...rest } = data;
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ data: rest, step, savedAt: Date.now() }));
  } catch {
    // Private mode or full storage: the form still works without a draft.
  }
};

export const loadCreatorDraft = (): { data: Partial<FormData>; step: number } | null => {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data: Partial<FormData>; step: number; savedAt: number };
    // Drafts older than 14 days are dropped.
    if (Date.now() - parsed.savedAt > 14 * 864e5) {
      window.localStorage.removeItem(DRAFT_KEY);
      return null;
    }
    return { data: parsed.data, step: parsed.step };
  } catch {
    return null;
  }
};

export const clearCreatorDraft = () => {
  try {
    window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    // ignore
  }
};

const orNull = (value: string | undefined | null) => (value && value.trim() ? value.trim() : null);

/** Sends only the answers that belong to the picked specialties. */
export const buildCreatorPayload = (data: FormData) => {
  const teaches = data.specialties.includes("INSTRUCTOR");
  const writes = ASK_AT_SIGNUP.AUTHOR && data.specialties.includes("AUTHOR");
  const makes = ASK_AT_SIGNUP.MAKER && data.specialties.includes("MAKER");
  return {
    email: data.email,
    password: data.password || undefined,
    profileImage: data.profileImage,
    displayName: data.displayName,
    DOB: data.DOB,
    gender: data.gender,
    nationality: orNull(data.nationality),
    phoneNumber: data.phoneNumber,
    address: data.address,
    city: data.city,
    qualifications: data.qualifications,
    experience: Number(data.experience) || 0,
    expertise: orNull(data.expertise),
    currentOrg: orNull(data.currentOrg),
    specialties: data.specialties,
    ...(teaches
      ? {
          proposedCourseCategory: data.proposedCourseCategory,
          courseLevel: data.courseLevel,
          courseType: data.courseType,
          teachingExperience: Number(data.teachingExperience) || 0,
          prevTeachingApproach: data.prevTeachingApproach,
          language: data.language,
          demoVideo: orNull(data.demoVideo),
        }
      : {}),
    author: writes
      ? {
          penName: orNull(data.author.penName),
          genres: data.author.genres,
          publishedWorks: data.author.publishedWorks
            .filter(work => work.title.trim())
            .map(work => ({
              title: work.title.trim(),
              publisher: orNull(work.publisher),
              year: work.year ? Number(work.year) : null,
              link: orNull(work.link),
            })),
          writingSample: orNull(data.author.writingSample),
        }
      : null,
    maker: makes
      ? {
          whatYouMake: data.maker.whatYouMake.trim(),
          category: data.maker.category.trim(),
          samplePhotos: data.maker.samplePhotos,
          source: data.maker.source || "OWN",
        }
      : null,
    bio: data.bio,
    headline: orNull(data.headline),
    slug: orNull(data.slug),
    skills: data.skills,
    website: orNull(data.website),
    socialAccount: data.socialAccount,
  };
};
