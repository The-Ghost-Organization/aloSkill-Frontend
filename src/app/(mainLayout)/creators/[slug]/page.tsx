import TrackView from "@/components/content/TrackView";
import {
  type CreatorBook,
  type CreatorCourse,
  type CreatorProduct,
  type CreatorProfile,
  type CreatorReview,
  type CreatorTab,
  fetchCreatorProfile,
  fetchCreatorState,
  fetchCreatorTab,
  resolveCreatorSlug,
  SITE_URL,
} from "@/lib/api/creator";
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarDays,
  Clock3,
  Facebook,
  Globe2,
  GraduationCap,
  Instagram,
  Linkedin,
  Sparkles,
  Twitter,
  Youtube,
} from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";
import { BookCard, CourseCard, EmptyState, ProductCard, ReviewCard, Stars } from "./CreatorCards";
import ShareButton from "./ShareButton";

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ tab?: string; page?: string; sort?: string; type?: string }>;
};

const SPECIALTY_LABEL: Record<string, string> = {
  INSTRUCTOR: "Instructor",
  AUTHOR: "Author",
  MAKER: "Tools & products",
};

const TIER_LABEL: Record<string, string> = {
  GOLD: "Gold creator",
  PLATINUM: "Platinum creator",
  PREMIUM: "Premium creator",
};

/**
 * One lookup per render, shared by generateMetadata and the page.
 * When there is no profile, `state` says why: under review, gone, never existed,
 * or `null` when the API could not be reached.
 */
const loadPage = cache(async (rawSlug: string) => {
  const slug = rawSlug.toLowerCase();
  const profile = await fetchCreatorProfile(slug);
  if (profile) return { profile, state: "LIVE" as const };
  const state = await fetchCreatorState(slug);
  if (state === "LIVE") {
    // Approved after the cached "not found" answer: read it again without the cache.
    const fresh = await fetchCreatorProfile(slug, true);
    return { profile: fresh, state: fresh ? state : null };
  }
  return { profile: null, state };
});

const roleWords = (profile: CreatorProfile) => {
  const words = profile.specialties
    .map(item => SPECIALTY_LABEL[item]?.toLowerCase())
    .filter(Boolean);
  if (words.length <= 1) return words[0] ?? "creator";
  return `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
};

const describe = (profile: CreatorProfile) =>
  (profile.headline ? `${profile.headline}. ` : "") +
  profile.bio.replace(/\s+/g, " ").slice(0, 155);

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const { profile, state } = await loadPage(slug);
  if (!profile) {
    return {
      title: state === "UNDER_REVIEW" ? "Creator profile under review" : "Creator not found",
      robots: { index: false },
    };
  }
  const url = `${SITE_URL}/creators/${profile.slug}`;
  const title = `${profile.displayName}, ${roleWords(profile)} on Aloskill`;
  const description = describe(profile);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "profile",
      url,
      title,
      description,
      images: profile.avatarUrl
        ? [{ url: profile.avatarUrl, alt: profile.displayName }]
        : undefined,
    },
    twitter: {
      card: "summary",
      title,
      description,
      images: profile.avatarUrl ? [profile.avatarUrl] : undefined,
    },
  };
}

function personJsonLd(profile: CreatorProfile, url: string) {
  const data = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url,
    dateModified: profile.updatedAt,
    mainEntity: {
      "@type": "Person",
      name: profile.displayName,
      url,
      image: profile.avatarUrl ?? undefined,
      description: profile.headline ?? undefined,
      jobTitle: profile.specialties.map(item => SPECIALTY_LABEL[item]).join(", "),
      knowsAbout: profile.skills.length ? profile.skills : undefined,
      worksFor: profile.currentOrg
        ? { "@type": "Organization", name: profile.currentOrg }
        : undefined,
      sameAs: [profile.website, ...profile.socialAccounts.map(item => item.url)].filter(Boolean),
    },
  };
  // Escape "<" so a value can never close the script tag.
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

const TABS: { key: CreatorTab; label: string; count: (p: CreatorProfile) => number | null }[] = [
  { key: "overview", label: "About me", count: () => null },
  { key: "courses", label: "My courses", count: p => p.stats.courses },
  { key: "books", label: "My books", count: p => p.stats.books },
  { key: "products", label: "My tools", count: p => p.stats.products },
  { key: "reviews", label: "Reviews", count: p => p.stats.reviews },
];

/** Reviews belong to courses and books, so the tab (with its empty state) only makes sense once one exists. */
const tabVisible = (key: CreatorTab, profile: CreatorProfile) => {
  if (key === "overview") return true;
  if (key === "reviews")
    return profile.stats.reviews > 0 || profile.stats.courses > 0 || profile.stats.books > 0;
  return (TABS.find(tab => tab.key === key)?.count(profile) ?? 0) > 0;
};

const SOCIAL_ICON: Record<string, typeof Facebook> = {
  FACEBOOK: Facebook,
  TWITTER: Twitter,
  INSTAGRAM: Instagram,
  LINKEDIN: Linkedin,
  YOUTUBE: Youtube,
};
const SOCIAL_LABEL: Record<string, string> = {
  TWITTER: "Twitter / X",
  LINKEDIN: "LinkedIn",
  YOUTUBE: "YouTube",
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(word => word.charAt(0).toUpperCase())
    .join("") || "A";

const firstSentence = (text: string) => {
  const flat = text.replace(/\s+/g, " ").trim();
  const match = /^(.{20,200}?[.!?।])\s/.exec(`${flat} `);
  return match?.[1] ?? (flat.length > 200 ? `${flat.slice(0, 197).trimEnd()}…` : flat);
};

const count = (value: number) => value.toLocaleString("en-BD");
const plural = (value: number, word: string) => `${count(value)} ${word}${value === 1 ? "" : "s"}`;

/** The main button in the header points at what this creator actually has. */
function primaryAction(profile: CreatorProfile) {
  const base = `/creators/${profile.slug}`;
  const book = profile.highlights.books[0];
  if (profile.stats.books === 1 && book)
    return { href: `/books/${book.id}`, label: "Get my book", icon: BookOpen };
  if (profile.stats.books > 1 && profile.specialties.includes("AUTHOR"))
    return { href: `${base}?tab=books`, label: "See my books", icon: BookOpen };
  if (profile.stats.courses > 0)
    return { href: `${base}?tab=courses`, label: "Explore my courses", icon: GraduationCap };
  if (profile.stats.books > 0)
    return { href: `${base}?tab=books`, label: "See my books", icon: BookOpen };
  if (profile.stats.products > 0)
    return { href: `${base}?tab=products`, label: "See my tools", icon: Sparkles };
  return null;
}

function Pager({
  base,
  page,
  totalPages,
  extra,
}: {
  base: string;
  page: number;
  totalPages: number;
  extra: string;
}) {
  if (totalPages <= 1) return null;
  const link = (target: number) => `${base}&page=${target}${extra}`;
  const button =
    "rounded-[10px] border border-[#ece6dc] bg-white px-4 py-2 font-semibold text-slate-700 hover:border-orange hover:text-orange-dark";
  return (
    <nav
      className='mt-8 flex items-center justify-center gap-3 text-sm'
      aria-label='Pages'
    >
      {page > 1 ? (
        <Link
          href={link(page - 1) as never}
          scroll={false}
          className={button}
        >
          Previous
        </Link>
      ) : null}
      <span className='text-slate-500'>
        Page {page} of {totalPages}
      </span>
      {page < totalPages ? (
        <Link
          href={link(page + 1) as never}
          scroll={false}
          className={button}
        >
          Next
        </Link>
      ) : null}
    </nav>
  );
}

function Chips({
  label,
  options,
  current,
  href,
}: {
  label: string;
  options: { key: string; label: string }[];
  current: string;
  href: (key: string) => string;
}) {
  return (
    <div
      className='flex flex-wrap gap-2 text-sm'
      role='group'
      aria-label={label}
    >
      {options.map(option => (
        <Link
          key={option.key || "all"}
          href={href(option.key) as never}
          scroll={false}
          aria-current={current === option.key ? "true" : undefined}
          className={`rounded-full px-3.5 py-1.5 font-semibold transition ${
            current === option.key
              ? "bg-orange text-white"
              : "bg-white text-slate-600 ring-1 ring-[#ece6dc] hover:ring-orange"
          }`}
        >
          {option.label}
        </Link>
      ))}
    </div>
  );
}

function SectionHead({
  title,
  link,
}: {
  title: string;
  link?: { href: string; label: string } | null;
}) {
  return (
    <div className='mb-4 flex items-end justify-between gap-3'>
      <h2 className='text-xl font-extrabold text-slate-900'>{title}</h2>
      {link && (
        <Link
          href={link.href as never}
          scroll={false}
          className='inline-flex items-center gap-1 text-sm font-bold text-orange-dark hover:underline'
        >
          {link.label}{" "}
          <ArrowRight
            className='h-4 w-4'
            aria-hidden='true'
          />
        </Link>
      )}
    </div>
  );
}

type Highlight = { label: string; text: string; href?: string };

/** "Highlights" timeline, built only from what the creator filled in or published. */
function highlightsFor(profile: CreatorProfile): Highlight[] {
  const items: Highlight[] = [];
  if (profile.qualifications.trim())
    items.push({ label: "Education", text: profile.qualifications.trim() });
  if (profile.experience > 0) {
    items.push({
      label: `${plural(profile.experience, "year")} of experience`,
      text: profile.currentOrg
        ? `Currently with ${profile.currentOrg}.`
        : "Hands-on work in the field.",
    });
  } else if (profile.currentOrg) {
    items.push({ label: "Current affiliation", text: profile.currentOrg });
  }
  if (profile.expertise?.trim()) items.push({ label: "Expertise", text: profile.expertise.trim() });
  const course = profile.highlights.courses[0];
  if (course) {
    items.push({
      label: profile.stats.courses > 1 ? "Most popular course" : "My course",
      text:
        course.enrollmentCount > 0
          ? `${course.title} · ${plural(course.enrollmentCount, "student")}`
          : course.title,
      href: `/courses/${course.id}`,
    });
  }
  const book = profile.highlights.books[0];
  if (book)
    items.push({
      label: profile.stats.books > 1 ? "Latest book" : "My book",
      text: book.title,
      href: `/books/${book.id}`,
    });
  return items;
}

export default async function CreatorPage({ params, searchParams }: PageProps) {
  const { slug: rawSlug } = await params;
  const query = await searchParams;
  const { profile, state } = await loadPage(rawSlug);

  if (!profile) {
    // The API is down or unreachable: show the error page, never a 404 that search engines keep.
    if (state === null) throw new Error("Creator API could not be reached.");
    if (state === "UNDER_REVIEW") return <UnderReview />;
    // A renamed page keeps working: send its old address to the new one.
    const moved = await resolveCreatorSlug({ oldSlug: rawSlug.toLowerCase() });
    if (moved) permanentRedirect(`/creators/${moved}`);
    notFound();
  }
  if (rawSlug !== profile.slug) permanentRedirect(`/creators/${profile.slug}`);

  const slug = profile.slug;
  const base = `/creators/${slug}`;
  const url = `${SITE_URL}${base}`;
  const visibleTabs = TABS.filter(tab => tabVisible(tab.key, profile));
  const tab: CreatorTab = visibleTabs.some(item => item.key === query.tab)
    ? (query.tab as CreatorTab)
    : "overview";
  const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
  const sort = ["popular", "newest", "rating"].includes(query.sort ?? "") ? query.sort! : "popular";
  const reviewType = query.type === "COURSE" || query.type === "BOOK" ? query.type : "";

  const list =
    tab === "courses"
      ? await fetchCreatorTab<CreatorCourse>(slug, "courses", page, `&sort=${sort}`)
      : tab === "books"
        ? await fetchCreatorTab<CreatorBook>(slug, "books", page)
        : tab === "products"
          ? await fetchCreatorTab<CreatorProduct>(slug, "products", page)
          : tab === "reviews"
            ? await fetchCreatorTab<CreatorReview>(
                slug,
                "reviews",
                page,
                reviewType ? `&type=${reviewType}` : ""
              )
            : null;

  const { stats } = profile;
  const tier = profile.tier && profile.tier !== "NONE" ? TIER_LABEL[profile.tier] : null;
  const tagline =
    profile.headline?.trim() || profile.expertise?.trim() || firstSentence(profile.bio);
  const action = primaryAction(profile);
  const highlights = highlightsFor(profile);
  const paragraphs = profile.bio
    .split(/\n\s*\n/)
    .map(part => part.trim())
    .filter(Boolean);

  // Quick facts: only real values, never placeholders.
  const facts = [
    profile.experience > 0 && { value: `${count(profile.experience)}+ yrs`, label: "Experience" },
    stats.students > 0 && {
      value: count(stats.students),
      label: stats.students === 1 ? "Student enrolled" : "Students enrolled",
    },
    stats.courses > 0 && {
      value: count(stats.courses),
      label: stats.courses === 1 ? "Course published" : "Courses published",
    },
    stats.books > 0 && {
      value: count(stats.books),
      label: stats.books === 1 ? "Book published" : "Books published",
    },
    stats.products > 0 && {
      value: count(stats.products),
      label: stats.products === 1 ? "Tool or product" : "Tools and products",
    },
    stats.rating !== null && {
      value: `${stats.rating.toFixed(1)} ★`,
      label: `Average from ${plural(stats.reviews, "review")}`,
    },
    profile.qualifications.trim() && {
      value: profile.qualifications.trim(),
      label: "Education",
      long: true,
    },
    profile.currentOrg && { value: profile.currentOrg, label: "Current affiliation", long: true },
  ]
    .filter((fact): fact is { value: string; label: string; long?: boolean } => Boolean(fact))
    .slice(0, 4);

  const nothingPublished = !stats.courses && !stats.books && !stats.products;

  return (
    <main className='min-h-screen bg-[#faf7f2] pb-20 text-slate-900'>
      <TrackView
        entityType='PROFILE'
        entityId={profile.userId}
      />
      <script
        type='application/ld+json'
        dangerouslySetInnerHTML={{ __html: personJsonLd(profile, url) }}
      />

      <div className='mx-auto max-w-5xl px-4 sm:px-6'>
        {/* Hero. The layout's fixed header is taller than its top padding, so the hero clears it here. */}
        <section
          className='pt-[118px] md:pt-16'
          aria-labelledby='creator-name'
        >
          <div className='overflow-hidden rounded-[18px] border border-[#ece6dc] bg-white'>
            {profile.coverImageUrl && (
              <div className='relative h-32 sm:h-44'>
                <Image
                  src={profile.coverImageUrl}
                  alt=''
                  fill
                  priority
                  sizes='(min-width: 1024px) 1024px, 100vw'
                  className='object-cover'
                />
              </div>
            )}
            <div className='flex flex-col items-center gap-6 p-6 text-center sm:flex-row sm:items-center sm:gap-8 sm:p-8 sm:text-left'>
              <div
                className={`relative h-28 w-28 shrink-0 overflow-hidden rounded-full border-[5px] border-orange/15 bg-linear-to-br from-orange to-orange-light sm:h-[132px] sm:w-[132px] ${
                  profile.coverImageUrl ? "-mt-20 shadow-md sm:-mt-24" : ""
                }`}
              >
                {profile.avatarUrl ? (
                  <Image
                    src={profile.avatarUrl}
                    alt={profile.displayName}
                    fill
                    sizes='132px'
                    className='object-cover'
                    priority
                  />
                ) : (
                  <span
                    className='flex h-full items-center justify-center text-4xl font-extrabold text-white'
                    aria-hidden='true'
                  >
                    {initials(profile.displayName)}
                  </span>
                )}
              </div>
              <div className='min-w-0 flex-1'>
                <p className='text-sm font-bold text-orange-dark'>Hey, I&apos;m</p>
                <h1
                  id='creator-name'
                  className='mt-0.5 break-words text-3xl font-extrabold leading-tight sm:text-[34px]'
                >
                  {profile.displayName}
                </h1>
                <div className='mt-3 flex flex-wrap items-center justify-center gap-2 sm:justify-start'>
                  {profile.specialties.map(item => (
                    <span
                      key={item}
                      className='rounded-full bg-orange/10 px-3 py-1 text-[13px] font-semibold text-orange-dark'
                    >
                      {SPECIALTY_LABEL[item]}
                    </span>
                  ))}
                  {tier && (
                    <span className='inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-[13px] font-semibold text-amber-800'>
                      <Award
                        className='h-3.5 w-3.5'
                        aria-hidden='true'
                      />{" "}
                      {tier}
                    </span>
                  )}
                </div>
                {tagline && <p className='mt-3 text-base leading-7 text-slate-500'>{tagline}</p>}
                {stats.rating !== null && (
                  <p className='mt-2 flex items-center justify-center gap-2 text-sm text-slate-600 sm:justify-start'>
                    <Stars rating={stats.rating} />
                    <span className='font-bold text-slate-800'>{stats.rating.toFixed(1)}</span>
                    <Link
                      href={`${base}?tab=reviews` as never}
                      scroll={false}
                      className='text-slate-500 hover:underline'
                    >
                      ({plural(stats.reviews, "review")})
                    </Link>
                  </p>
                )}
                <div className='mt-5 flex flex-wrap justify-center gap-2.5 sm:justify-start'>
                  {action && (
                    <Link
                      href={action.href as never}
                      scroll={false}
                      className='inline-flex items-center gap-2 rounded-[10px] border-2 border-orange bg-orange px-4 py-2 text-sm font-bold text-white transition hover:bg-orange-dark hover:border-orange-dark'
                    >
                      <action.icon
                        className='h-4 w-4'
                        aria-hidden='true'
                      />
                      {action.label}
                    </Link>
                  )}
                  <ShareButton
                    url={url}
                    title={profile.displayName}
                    label='Share profile'
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Quick facts */}
        {facts.length > 0 && (
          <section
            className='mt-4 grid grid-cols-2 gap-3 sm:gap-3.5 md:grid-cols-4'
            aria-label='Quick facts'
          >
            {facts.map(fact => (
              <div
                key={fact.label}
                className='rounded-[18px] border border-[#ece6dc] bg-white p-4 sm:p-[18px]'
              >
                <p
                  className={`break-words font-extrabold ${fact.long ? "line-clamp-2 text-base leading-snug" : "text-[22px]"}`}
                  title={fact.value}
                >
                  {fact.value}
                </p>
                <p className='mt-0.5 text-[13px] text-slate-500'>{fact.label}</p>
              </div>
            ))}
          </section>
        )}

        {/* Tabs */}
        <nav
          className='mt-8 flex gap-1 overflow-x-auto border-b-2 border-[#ece6dc]'
          aria-label='Profile sections'
        >
          {visibleTabs.map(item => {
            const active = item.key === tab;
            const total = item.count(profile);
            return (
              <Link
                key={item.key}
                href={(item.key === "overview" ? base : `${base}?tab=${item.key}`) as never}
                aria-current={active ? "page" : undefined}
                scroll={false}
                className={`-mb-0.5 whitespace-nowrap border-b-[3px] px-4 py-2.5 text-[15px] font-bold transition ${
                  active
                    ? "border-orange text-orange-dark"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                {item.label}
                {total ? ` (${count(total)})` : ""}
              </Link>
            );
          })}
        </nav>

        <div className='pt-6'>
          {tab === "overview" && (
            <div className='space-y-10'>
              <section className='rounded-[18px] border border-[#ece6dc] bg-white p-6 sm:p-7'>
                <h2 className='text-[22px] font-extrabold'>So, who am I?</h2>
                <div className='mt-3 space-y-3 text-[15px] leading-7 text-slate-600'>
                  {paragraphs.map((paragraph, index) => (
                    <p
                      key={index}
                      className='whitespace-pre-line'
                    >
                      {paragraph}
                    </p>
                  ))}
                </div>

                {highlights.length > 0 && (
                  <ul
                    className='mt-6 border-l-[3px] border-orange/15'
                    aria-label='Highlights'
                  >
                    {highlights.map(item => (
                      <li
                        key={item.label}
                        className='relative pb-4 pl-5 last:pb-0'
                      >
                        <span
                          className='absolute -left-[9px] top-1.5 h-3.5 w-3.5 rounded-full bg-orange'
                          aria-hidden='true'
                        />
                        <strong className='block text-slate-900'>{item.label}</strong>
                        {item.href ? (
                          <Link
                            href={item.href as never}
                            className='text-sm text-slate-600 hover:text-orange-dark hover:underline'
                          >
                            {item.text}
                          </Link>
                        ) : (
                          <span className='text-sm text-slate-600'>{item.text}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                {profile.skills.length > 0 && (
                  <div className='mt-6'>
                    <h3 className='text-sm font-bold text-slate-900'>What I can help with</h3>
                    <div className='mt-2 flex flex-wrap gap-2'>
                      {profile.skills.map(skill => (
                        <span
                          key={skill}
                          className='rounded-full bg-[#faf7f2] px-3 py-1 text-sm text-slate-600 ring-1 ring-[#ece6dc]'
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {(profile.website || profile.socialAccounts.length > 0) && (
                  <ul
                    className='mt-6 flex flex-wrap gap-2.5'
                    aria-label='Links'
                  >
                    {profile.website && (
                      <li>
                        <a
                          href={profile.website}
                          target='_blank'
                          rel='noopener noreferrer nofollow'
                          className='inline-flex items-center gap-2 rounded-full border border-[#ece6dc] bg-[#faf7f2] px-3.5 py-2 text-sm font-semibold text-slate-800 transition hover:border-orange hover:text-orange-dark'
                        >
                          <Globe2
                            className='h-4 w-4'
                            aria-hidden='true'
                          />{" "}
                          Website
                        </a>
                      </li>
                    )}
                    {profile.socialAccounts.map(social => {
                      const Icon = SOCIAL_ICON[social.platform] ?? Globe2;
                      const name =
                        SOCIAL_LABEL[social.platform] ??
                        social.platform.charAt(0) + social.platform.slice(1).toLowerCase();
                      return (
                        <li key={social.url}>
                          <a
                            href={social.url}
                            target='_blank'
                            rel='noopener noreferrer nofollow'
                            className='inline-flex items-center gap-2 rounded-full border border-[#ece6dc] bg-[#faf7f2] px-3.5 py-2 text-sm font-semibold text-slate-800 transition hover:border-orange hover:text-orange-dark'
                          >
                            <Icon
                              className='h-4 w-4'
                              aria-hidden='true'
                            />{" "}
                            {name}
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                )}

                <p className='mt-6 flex items-center gap-2 text-xs text-slate-400'>
                  <CalendarDays
                    className='h-3.5 w-3.5'
                    aria-hidden='true'
                  />
                  On Aloskill since{" "}
                  {new Date(profile.memberSince).toLocaleDateString("en-GB", {
                    month: "long",
                    year: "numeric",
                  })}
                </p>
              </section>

              {profile.highlights.courses.length > 0 && (
                <section>
                  <SectionHead
                    title={stats.courses > 1 ? "Popular courses" : "My course"}
                    link={
                      stats.courses > profile.highlights.courses.length
                        ? {
                            href: `${base}?tab=courses`,
                            label: `All ${count(stats.courses)} courses`,
                          }
                        : null
                    }
                  />
                  <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-3'>
                    {profile.highlights.courses.map(course => (
                      <CourseCard
                        key={course.id}
                        course={course}
                      />
                    ))}
                  </div>
                </section>
              )}

              {profile.highlights.books.length > 0 && (
                <section>
                  <SectionHead
                    title={stats.books > 1 ? "Latest books" : "My book"}
                    link={
                      stats.books > profile.highlights.books.length
                        ? { href: `${base}?tab=books`, label: `All ${count(stats.books)} books` }
                        : null
                    }
                  />
                  {profile.highlights.books.length === 1 ? (
                    profile.highlights.books.map(book => (
                      <BookCard
                        key={book.id}
                        book={book}
                      />
                    ))
                  ) : (
                    <div className='grid gap-4 md:grid-cols-2'>
                      {profile.highlights.books.map(book => (
                        <BookCard
                          key={book.id}
                          book={book}
                          compact
                        />
                      ))}
                    </div>
                  )}
                </section>
              )}

              {profile.highlights.products.length > 0 && (
                <section>
                  <SectionHead
                    title='Tools and products'
                    link={
                      stats.products > profile.highlights.products.length
                        ? { href: `${base}?tab=products`, label: `All ${count(stats.products)}` }
                        : null
                    }
                  />
                  <div className='grid grid-cols-2 gap-4 lg:grid-cols-3'>
                    {profile.highlights.products.map(product => (
                      <ProductCard
                        key={product.id}
                        product={product}
                      />
                    ))}
                  </div>
                </section>
              )}

              {nothingPublished && (
                <EmptyState
                  title='New on Aloskill'
                  text={`${profile.displayName} is getting their first course or book ready. Check back soon.`}
                  action={
                    <Link
                      href='/courses'
                      className='rounded-[10px] bg-orange px-4 py-2 text-sm font-bold text-white hover:bg-orange-dark'
                    >
                      Explore other courses
                    </Link>
                  }
                />
              )}
            </div>
          )}

          {tab === "courses" && list && (
            <section>
              <div className='mb-5 flex flex-wrap items-center justify-between gap-3'>
                <h2 className='text-xl font-extrabold'>Courses by {profile.displayName}</h2>
                {list.total > 1 && (
                  <Chips
                    label='Sort courses'
                    current={sort}
                    href={key => `${base}?tab=courses&sort=${key}`}
                    options={[
                      { key: "popular", label: "Popular" },
                      { key: "newest", label: "Newest" },
                      { key: "rating", label: "Top rated" },
                    ]}
                  />
                )}
              </div>
              <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-3'>
                {(list.items as CreatorCourse[]).map(course => (
                  <CourseCard
                    key={course.id}
                    course={course}
                  />
                ))}
              </div>
              {list.items.length === 0 && <EmptyState text='No courses on this page.' />}
              <Pager
                base={`${base}?tab=courses`}
                page={list.page}
                totalPages={list.totalPages}
                extra={`&sort=${sort}`}
              />
            </section>
          )}

          {tab === "books" && list && (
            <section>
              <h2 className='mb-5 text-xl font-extrabold'>Books by {profile.displayName}</h2>
              <div className={`grid gap-4 ${list.items.length > 1 ? "lg:grid-cols-2" : ""}`}>
                {(list.items as CreatorBook[]).map(book => (
                  <BookCard
                    key={book.id}
                    book={book}
                  />
                ))}
              </div>
              {list.items.length === 0 && <EmptyState text='No books on this page.' />}
              <Pager
                base={`${base}?tab=books`}
                page={list.page}
                totalPages={list.totalPages}
                extra=''
              />
            </section>
          )}

          {tab === "products" && list && (
            <section>
              <h2 className='mb-5 text-xl font-extrabold'>
                Tools and products by {profile.displayName}
              </h2>
              <div className='grid grid-cols-2 gap-4 lg:grid-cols-4'>
                {(list.items as CreatorProduct[]).map(product => (
                  <ProductCard
                    key={product.id}
                    product={product}
                  />
                ))}
              </div>
              {list.items.length === 0 && <EmptyState text='No tools on this page.' />}
              <Pager
                base={`${base}?tab=products`}
                page={list.page}
                totalPages={list.totalPages}
                extra=''
              />
            </section>
          )}

          {tab === "reviews" && list && (
            <section>
              <div className='mb-5 flex flex-wrap items-center justify-between gap-4 rounded-[18px] border border-[#ece6dc] bg-white p-5'>
                <div>
                  <h2 className='font-extrabold'>Student and reader reviews</h2>
                  {stats.rating !== null ? (
                    <div className='mt-1 flex items-center gap-2 text-sm text-slate-600'>
                      <span className='text-2xl font-extrabold text-slate-900'>
                        {stats.rating.toFixed(1)}
                      </span>
                      <Stars rating={stats.rating} />
                      <span>from {plural(stats.reviews, "review")}</span>
                    </div>
                  ) : (
                    <p className='mt-1 text-sm text-slate-500'>Average rating: not yet available</p>
                  )}
                </div>
                {stats.reviews > 0 && stats.courses > 0 && stats.books > 0 && (
                  <Chips
                    label='Filter reviews'
                    current={reviewType}
                    href={key => `${base}?tab=reviews${key ? `&type=${key}` : ""}`}
                    options={[
                      { key: "", label: "All" },
                      { key: "COURSE", label: "Courses" },
                      { key: "BOOK", label: "Books" },
                    ]}
                  />
                )}
              </div>
              <div className='space-y-4'>
                {(list.items as CreatorReview[]).map(review => (
                  <ReviewCard
                    key={review.id}
                    review={review}
                  />
                ))}
                {list.items.length === 0 && (
                  <EmptyState
                    title={reviewType ? "No reviews of this kind yet" : "No reviews yet"}
                    text='Reviews from learners and readers who bought a course or book show up here once they are approved.'
                  />
                )}
              </div>
              <Pager
                base={`${base}?tab=reviews`}
                page={list.page}
                totalPages={list.totalPages}
                extra={reviewType ? `&type=${reviewType}` : ""}
              />
            </section>
          )}

          {tab !== "overview" && !list && (
            <EmptyState text='This section could not be loaded. Please try again in a moment.' />
          )}
        </div>
      </div>
    </main>
  );
}

function UnderReview() {
  return (
    <main className='flex min-h-[60vh] items-center justify-center bg-slate-50 px-4 py-16'>
      <div className='max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm'>
        <div className='mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-50'>
          <Clock3
            className='h-7 w-7 text-amber-500'
            aria-hidden='true'
          />
        </div>
        <h1 className='mt-5 text-xl font-bold text-slate-900'>This creator page is under review</h1>
        <p className='mt-2 text-sm leading-6 text-slate-600'>
          Our team checks every new creator before their page goes live. This usually takes a day or
          two. Please check back soon.
        </p>
        <div className='mt-6 flex flex-wrap justify-center gap-3'>
          <Link
            href='/creators'
            className='rounded-lg bg-orange px-4 py-2 text-sm font-semibold text-white'
          >
            Browse creators
          </Link>
          <Link
            href='/courses'
            className='rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700'
          >
            Explore courses
          </Link>
        </div>
      </div>
    </main>
  );
}
