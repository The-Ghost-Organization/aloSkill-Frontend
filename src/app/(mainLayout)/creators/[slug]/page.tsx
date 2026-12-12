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
import { Briefcase, CalendarDays, Clock3, Globe2, GraduationCap, Star, UserRound } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";
import { BookCard, CourseCard, EmptyState, ProductCard, ReviewCard } from "./CreatorCards";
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

const TIER_LABEL: Record<string, string> = { GOLD: "Gold creator", PLATINUM: "Platinum creator", PREMIUM: "Premium creator" };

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
  const words = profile.specialties.map(item => SPECIALTY_LABEL[item]?.toLowerCase()).filter(Boolean);
  if (words.length <= 1) return words[0] ?? "creator";
  return `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
};

const describe = (profile: CreatorProfile) =>
  (profile.headline ? `${profile.headline}. ` : "") + profile.bio.replace(/\s+/g, " ").slice(0, 155);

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
      images: profile.avatarUrl ? [{ url: profile.avatarUrl, alt: profile.displayName }] : undefined,
    },
    twitter: { card: "summary", title, description, images: profile.avatarUrl ? [profile.avatarUrl] : undefined },
  };
}

const TABS: { key: CreatorTab; label: string; count: (p: CreatorProfile) => number | null }[] = [
  { key: "overview", label: "Overview", count: () => null },
  { key: "courses", label: "Courses", count: p => p.stats.courses },
  { key: "books", label: "Books", count: p => p.stats.books },
  { key: "products", label: "Tools", count: p => p.stats.products },
  { key: "reviews", label: "Reviews", count: p => p.stats.reviews },
];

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
      worksFor: profile.currentOrg ? { "@type": "Organization", name: profile.currentOrg } : undefined,
      sameAs: [profile.website, ...profile.socialAccounts.map(item => item.url)].filter(Boolean),
    },
  };
  // Escape "<" so a value can never close the script tag.
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

function Pager({ base, page, totalPages, extra }: { base: string; page: number; totalPages: number; extra: string }) {
  if (totalPages <= 1) return null;
  const link = (target: number) => `${base}&page=${target}${extra}`;
  return (
    <nav className='mt-8 flex items-center justify-center gap-3 text-sm' aria-label='Pages'>
      {page > 1 ? (
        <Link href={link(page - 1) as never} className='rounded-lg border border-slate-200 bg-white px-3 py-2 hover:border-orange-300'>
          Previous
        </Link>
      ) : null}
      <span className='text-slate-500'>
        Page {page} of {totalPages}
      </span>
      {page < totalPages ? (
        <Link href={link(page + 1) as never} className='rounded-lg border border-slate-200 bg-white px-3 py-2 hover:border-orange-300'>
          Next
        </Link>
      ) : null}
    </nav>
  );
}

function Highlights<T>({
  title,
  items,
  total,
  tab,
  slug,
  render,
  grid,
}: {
  title: string;
  items: T[];
  total: number;
  tab: CreatorTab;
  slug: string;
  render: (item: T) => React.ReactNode;
  grid: string;
}) {
  if (!items.length) return null;
  return (
    <section>
      <div className='mb-3 flex items-end justify-between'>
        <h2 className='text-lg font-bold text-slate-900'>{title}</h2>
        {total > items.length && (
          <Link href={`/creators/${slug}?tab=${tab}` as never} className='text-sm font-semibold text-orange-600 hover:underline'>
            See all {total}
          </Link>
        )}
      </div>
      <div className={grid}>{items.map(render)}</div>
    </section>
  );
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
  const url = `${SITE_URL}/creators/${slug}`;
  const visibleTabs = TABS.filter(tab => tab.key === "overview" || (tab.count(profile) ?? 0) > 0);
  const tab: CreatorTab = visibleTabs.some(item => item.key === query.tab) ? (query.tab as CreatorTab) : "overview";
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
            ? await fetchCreatorTab<CreatorReview>(slug, "reviews", page, reviewType ? `&type=${reviewType}` : "")
            : null;

  const tier = profile.tier && profile.tier !== "NONE" ? TIER_LABEL[profile.tier] : null;
  const stats = [
    { label: "Students", value: profile.stats.students, show: profile.stats.courses > 0 },
    { label: "Courses", value: profile.stats.courses, show: profile.stats.courses > 0 },
    { label: "Books", value: profile.stats.books, show: profile.stats.books > 0 },
    { label: "Products", value: profile.stats.products, show: profile.stats.products > 0 },
  ].filter(item => item.show);

  return (
    <main className='min-h-screen bg-slate-50 pb-16'>
      <TrackView entityType='PROFILE' entityId={profile.userId} />
      <script type='application/ld+json' dangerouslySetInnerHTML={{ __html: personJsonLd(profile, url) }} />

      {/* Header */}
      <section className='border-b border-slate-200 bg-white'>
        <div className='relative h-36 bg-linear-to-br from-orange-100 via-amber-50 to-blue-100 sm:h-48'>
          {profile.coverImageUrl && (
            <Image src={profile.coverImageUrl} alt='' fill priority sizes='100vw' className='object-cover' />
          )}
        </div>
        <div className='mx-auto max-w-6xl px-4 sm:px-6 lg:px-8'>
          <div className='-mt-12 flex flex-col gap-5 pb-6 sm:-mt-14 sm:flex-row sm:items-start'>
            <div className='relative h-24 w-24 shrink-0 overflow-hidden rounded-3xl border-4 border-white bg-orange-100 shadow-md sm:h-28 sm:w-28'>
              {profile.avatarUrl ? (
                <Image src={profile.avatarUrl} alt={profile.displayName} fill sizes='112px' className='object-cover' priority />
              ) : (
                <UserRound className='m-auto mt-6 h-12 w-12 text-orange-500' aria-hidden='true' />
              )}
            </div>
            <div className='min-w-0 flex-1 sm:pt-16'>
              <h1 className='text-2xl font-black tracking-tight text-slate-950 sm:text-3xl'>{profile.displayName}</h1>
              {profile.headline && <p className='mt-1 text-sm font-medium text-slate-600 sm:text-base'>{profile.headline}</p>}
              <div className='mt-3 flex flex-wrap items-center gap-2'>
                {profile.specialties.map(item => (
                  <span key={item} className='rounded-full bg-orange-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-orange-700'>
                    {SPECIALTY_LABEL[item]}
                  </span>
                ))}
                {tier && (
                  <span className='rounded-full bg-amber-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-800'>{tier}</span>
                )}
                {profile.stats.rating !== null && (
                  <span className='inline-flex items-center gap-1 text-sm font-semibold text-slate-700'>
                    <Star className='h-4 w-4 fill-amber-400 text-amber-400' aria-hidden='true' />
                    {profile.stats.rating.toFixed(1)}
                    <span className='font-normal text-slate-400'>({profile.stats.reviews} reviews)</span>
                  </span>
                )}
              </div>
            </div>
            <div className='flex gap-2 sm:pt-16'>
              <ShareButton url={url} title={profile.displayName} />
            </div>
          </div>

          {stats.length > 0 && (
            <dl className='flex flex-wrap gap-x-8 gap-y-2 pb-5'>
              {stats.map(item => (
                <div key={item.label}>
                  <dt className='text-xs text-slate-500'>{item.label}</dt>
                  <dd className='text-lg font-bold text-slate-900'>{item.value.toLocaleString("en-BD")}</dd>
                </div>
              ))}
            </dl>
          )}

          <nav className='-mb-px flex gap-6 overflow-x-auto' aria-label='Profile sections'>
            {visibleTabs.map(item => {
              const active = item.key === tab;
              const count = item.count(profile);
              return (
                <Link
                  key={item.key}
                  href={(item.key === "overview" ? `/creators/${slug}` : `/creators/${slug}?tab=${item.key}`) as never}
                  aria-current={active ? "page" : undefined}
                  scroll={false}
                  className={`whitespace-nowrap border-b-2 pb-3 text-sm font-semibold transition ${
                    active ? "border-orange-500 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {item.label}
                  {count ? <span className='ml-1.5 text-xs font-normal text-slate-400'>{count}</span> : null}
                </Link>
              );
            })}
          </nav>
        </div>
      </section>

      <div className='mx-auto max-w-6xl px-4 pt-8 sm:px-6 lg:px-8'>
        {tab === "overview" && (
          <div className='grid gap-8 lg:grid-cols-[300px_1fr]'>
            <aside className='h-fit space-y-5 rounded-2xl border border-slate-200 bg-white p-5'>
              <div>
                <h2 className='font-bold text-slate-900'>About</h2>
                <p className='mt-2 whitespace-pre-line text-sm leading-6 text-slate-600'>{profile.bio}</p>
              </div>
              {profile.expertise && (
                <p className='flex items-start gap-2 text-sm text-slate-600'>
                  <GraduationCap className='mt-0.5 h-4 w-4 shrink-0 text-slate-400' aria-hidden='true' />
                  {profile.expertise}
                </p>
              )}
              <p className='flex items-start gap-2 text-sm text-slate-600'>
                <Briefcase className='mt-0.5 h-4 w-4 shrink-0 text-slate-400' aria-hidden='true' />
                <span>
                  {profile.qualifications}
                  {profile.experience > 0 && ` · ${profile.experience} years experience`}
                  {profile.currentOrg && ` · ${profile.currentOrg}`}
                </span>
              </p>
              {profile.skills.length > 0 && (
                <div className='flex flex-wrap gap-1.5'>
                  {profile.skills.map(skill => (
                    <span key={skill} className='rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600'>
                      {skill}
                    </span>
                  ))}
                </div>
              )}
              {(profile.website || profile.socialAccounts.length > 0) && (
                <ul className='space-y-1.5 text-sm'>
                  {profile.website && (
                    <li>
                      <a href={profile.website} target='_blank' rel='noopener noreferrer nofollow' className='inline-flex items-center gap-2 text-orange-600 hover:underline'>
                        <Globe2 className='h-4 w-4' aria-hidden='true' /> Website
                      </a>
                    </li>
                  )}
                  {profile.socialAccounts.map(social => (
                    <li key={social.url}>
                      <a href={social.url} target='_blank' rel='noopener noreferrer nofollow' className='text-orange-600 hover:underline'>
                        {social.platform.charAt(0) + social.platform.slice(1).toLowerCase()}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              <p className='flex items-center gap-2 text-xs text-slate-400'>
                <CalendarDays className='h-3.5 w-3.5' aria-hidden='true' />
                On Aloskill since {new Date(profile.memberSince).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}
              </p>
            </aside>

            <div className='space-y-10'>
              <Highlights
                title='Top courses'
                items={profile.highlights.courses}
                total={profile.stats.courses}
                tab='courses'
                slug={slug}
                grid='grid gap-4 sm:grid-cols-2 xl:grid-cols-3'
                render={course => <CourseCard key={course.id} course={course} />}
              />
              <Highlights
                title='Latest books'
                items={profile.highlights.books}
                total={profile.stats.books}
                tab='books'
                slug={slug}
                grid='grid gap-4 md:grid-cols-2 xl:grid-cols-3'
                render={book => <BookCard key={book.id} book={book} />}
              />
              <Highlights
                title='Tools and products'
                items={profile.highlights.products}
                total={profile.stats.products}
                tab='products'
                slug={slug}
                grid='grid grid-cols-2 gap-4 xl:grid-cols-3'
                render={product => <ProductCard key={product.id} product={product} />}
              />
              {!profile.highlights.courses.length && !profile.highlights.books.length && !profile.highlights.products.length && (
                <EmptyState text={`${profile.displayName} has not published anything yet. Check back soon.`} />
              )}
            </div>
          </div>
        )}

        {tab === "courses" && list && (
          <section>
            <div className='mb-4 flex flex-wrap items-center justify-between gap-3'>
              <h2 className='text-lg font-bold text-slate-900'>Courses by {profile.displayName}</h2>
              <div className='flex gap-2 text-sm' role='group' aria-label='Sort courses'>
                {[
                  { key: "popular", label: "Popular" },
                  { key: "newest", label: "Newest" },
                  { key: "rating", label: "Top rated" },
                ].map(option => (
                  <Link
                    key={option.key}
                    href={`/creators/${slug}?tab=courses&sort=${option.key}` as never}
                    scroll={false}
                    aria-current={sort === option.key ? "true" : undefined}
                    className={`rounded-full px-3 py-1 ${sort === option.key ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}
                  >
                    {option.label}
                  </Link>
                ))}
              </div>
            </div>
            <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-3'>
              {(list.items as CreatorCourse[]).map(course => (
                <CourseCard key={course.id} course={course} />
              ))}
            </div>
            <Pager base={`/creators/${slug}?tab=courses`} page={list.page} totalPages={list.totalPages} extra={`&sort=${sort}`} />
          </section>
        )}

        {tab === "books" && list && (
          <section>
            <h2 className='mb-4 text-lg font-bold text-slate-900'>Books by {profile.displayName}</h2>
            <div className='grid gap-4 md:grid-cols-2 lg:grid-cols-3'>
              {(list.items as CreatorBook[]).map(book => (
                <BookCard key={book.id} book={book} />
              ))}
            </div>
            <Pager base={`/creators/${slug}?tab=books`} page={list.page} totalPages={list.totalPages} extra='' />
          </section>
        )}

        {tab === "products" && list && (
          <section>
            <h2 className='mb-4 text-lg font-bold text-slate-900'>Tools and products by {profile.displayName}</h2>
            <div className='grid grid-cols-2 gap-4 lg:grid-cols-4'>
              {(list.items as CreatorProduct[]).map(product => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
            <Pager base={`/creators/${slug}?tab=products`} page={list.page} totalPages={list.totalPages} extra='' />
          </section>
        )}

        {tab === "reviews" && list && (
          <section className='mx-auto max-w-3xl'>
            <div className='mb-4 flex flex-wrap items-center justify-between gap-3'>
              <h2 className='text-lg font-bold text-slate-900'>What learners and readers say</h2>
              <div className='flex gap-2 text-sm' role='group' aria-label='Filter reviews'>
                {[
                  { key: "", label: "All" },
                  { key: "COURSE", label: "Courses" },
                  { key: "BOOK", label: "Books" },
                ].map(option => (
                  <Link
                    key={option.key || "all"}
                    href={`/creators/${slug}?tab=reviews${option.key ? `&type=${option.key}` : ""}` as never}
                    scroll={false}
                    aria-current={reviewType === option.key ? "true" : undefined}
                    className={`rounded-full px-3 py-1 ${reviewType === option.key ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}
                  >
                    {option.label}
                  </Link>
                ))}
              </div>
            </div>
            <div className='space-y-4'>
              {(list.items as CreatorReview[]).map(review => (
                <ReviewCard key={review.id} review={review} />
              ))}
              {list.items.length === 0 && <EmptyState text='No reviews of this kind yet.' />}
            </div>
            <Pager
              base={`/creators/${slug}?tab=reviews`}
              page={list.page}
              totalPages={list.totalPages}
              extra={reviewType ? `&type=${reviewType}` : ""}
            />
          </section>
        )}

        {tab !== "overview" && !list && <EmptyState text='This section could not be loaded. Please try again in a moment.' />}
      </div>
    </main>
  );
}

function UnderReview() {
  return (
    <main className='flex min-h-[60vh] items-center justify-center bg-slate-50 px-4 py-16'>
      <div className='max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm'>
        <div className='mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-50'>
          <Clock3 className='h-7 w-7 text-amber-500' aria-hidden='true' />
        </div>
        <h1 className='mt-5 text-xl font-bold text-slate-900'>This creator page is under review</h1>
        <p className='mt-2 text-sm leading-6 text-slate-600'>
          Our team checks every new creator before their page goes live. This usually takes a day or two. Please check
          back soon.
        </p>
        <div className='mt-6 flex flex-wrap justify-center gap-3'>
          <Link href='/creators' className='rounded-lg bg-orange px-4 py-2 text-sm font-semibold text-white'>
            Browse creators
          </Link>
          <Link href='/courses' className='rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700'>
            Explore courses
          </Link>
        </div>
      </div>
    </main>
  );
}
