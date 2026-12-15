"use client";

import {
  BOOKS_CATALOG_HREF,
  CATALOG_PATH,
  CATALOG_TAB_PARAM,
  PRODUCT_CATEGORY_PARAM,
  parseCatalogTab,
  productsHref,
} from "@/components/products/catalog";
import { creatorHref, usePublicCreators } from "@/lib/creators/usePublicCreators";
import { useProductCategories } from "@/lib/products/useProductCategories";
import {
  BookOpen,
  CalendarDays,
  ChevronDown,
  Facebook,
  Gift,
  GraduationCap,
  HandCoins,
  Home,
  Instagram,
  Library,
  LifeBuoy,
  type LucideIcon,
  MessageCircle,
  Package,
  Route,
  Search,
  ShoppingBag,
  Star,
  Trophy,
  Twitter,
  Users,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, Suspense, useEffect, useId, useState } from "react";

interface LeftSidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

type NavLinkItem = {
  icon: LucideIcon;
  label: string;
  href: string;
  color: string;
  /** Small highlight next to the label, e.g. "Offer". */
  badge?: string;
  /** Set to false to hide the item without deleting it. */
  enabled?: boolean;
  /** Show a few featured instructors and writers under this item. */
  showFeaturedCreators?: boolean;
};
type NavGroupItem = {
  icon: LucideIcon;
  label: string;
  color: string;
  group: "products";
  enabled?: boolean;
};
type NavItem = NavLinkItem | NavGroupItem;

/** How many instructors/writers the sidebar lists under "Instructors & Writers". */
const FEATURED_CREATOR_COUNT = 4;

const navItems: NavItem[] = [
  { icon: Home, label: "Home", href: "/", color: "text-orange-dark" },
  { icon: BookOpen, label: "Courses", href: "/courses", color: "text-orange-dark", enabled: false },
  { icon: Package, label: "Bundles", href: "/bundles", color: "text-orange-500" },
  {
    icon: Gift,
    label: "Books Bundle Offer",
    href: "/bundles?kind=books",
    color: "text-rose-500",
  },
  {
    icon: GraduationCap,
    label: "Instructors & Writers",
    href: "/instructors",
    color: "text-blue-500",
    showFeaturedCreators: true,
  },
  { icon: Users, label: "Students Hub", href: "/studentHub", color: "text-green-500", enabled: false },
  { icon: Library, label: "Books", href: BOOKS_CATALOG_HREF, color: "text-purple-500" },
  { icon: ShoppingBag, label: "Products", color: "text-teal-600", group: "products" },
  { icon: CalendarDays, label: "Events & Workshops", href: "/events", color: "text-pink-500", enabled: false },
  { icon: Trophy, label: "Challenges", href: "/challenges", color: "text-yellow-500", enabled: false },
  { icon: MessageCircle, label: "Community", href: "/community", color: "text-indigo-500", enabled: false },
  { icon: Route, label: "Career & Skill Path", href: "/career", color: "text-sky-500", enabled: false },
  { icon: HandCoins, label: "Earn with AloSkill", href: "/earn", color: "text-emerald-500" },
  { icon: Star, label: "Success Stories", href: "/successStories", color: "text-amber-500" },
  { icon: LifeBuoy, label: "Help & Support", href: "/help", color: "text-rose-500" },
];
const linkBase = "flex items-center gap-3 px-2 py-3 rounded-lg transition-all duration-200";
const linkActive = "bg-orange-50 text-orange-600 font-semibold shadow-sm";
const linkIdle = "text-gray-700 hover:bg-gray-50 hover:text-gray-900";

/** Is the products tab (or a product detail page) open? */
function isProductsRoute(pathname: string, tab: string | null): boolean {
  if (pathname.startsWith("/products")) return true;
  return pathname === CATALOG_PATH && parseCatalogTab(tab) === "products";
}

function ProductsGroup({
  item,
  pathname,
  tab,
  activeCategory,
  onNavigate,
}: {
  item: NavGroupItem;
  pathname: string;
  tab: string | null;
  activeCategory: string | null;
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const active = isProductsRoute(pathname, tab);
  const [expanded, setExpanded] = useState(active);
  const [query, setQuery] = useState("");
  const panelId = useId();
  const Icon = item.icon;
  const categories = useProductCategories();

  // Auto-expand when the user lands on a products route.
  useEffect(() => {
    if (active) setExpanded(true);
  }, [active]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    router.push(productsHref({ search: query }) as never);
    onNavigate?.();
  };

  const children = [
    { key: "all", label: "All Products", href: productsHref(), isActive: active && !activeCategory },
    ...categories.map(category => ({
      key: category,
      label: category,
      href: productsHref({ category }),
      isActive: active && activeCategory === category,
    })),
  ];

  return (
    <div>
      <button
        type='button'
        onClick={() => setExpanded(v => !v)}
        aria-expanded={expanded}
        aria-controls={panelId}
        className={`w-full ${linkBase} ${active ? "text-orange-600 font-semibold" : linkIdle}`}
      >
        <Icon className={`w-5 h-5 shrink-0 ${active ? "text-orange-500" : item.color}`} />
        <span className='text-sm leading-snug flex-1 text-left'>{item.label}</span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-gray-400 transition-transform duration-200 ${
            expanded ? "rotate-180" : ""
          }`}
          aria-hidden='true'
        />
      </button>

      <div
        id={panelId}
        hidden={!expanded}
        className='mt-1 ml-4 pl-3 border-l border-gray-200 space-y-1'
      >
        <form
          role='search'
          onSubmit={submit}
          className='relative px-1 pb-1'
        >
          <label
            htmlFor={`${panelId}-q`}
            className='sr-only'
          >
            Search products
          </label>
          <Search
            className='pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 -mt-0.5 w-3.5 h-3.5 text-gray-400'
            aria-hidden='true'
          />
          <input
            id={`${panelId}-q`}
            type='search'
            value={query}
            maxLength={120}
            onChange={e => setQuery(e.target.value)}
            placeholder='e.g. Daily Planner'
            className='w-full rounded-lg border border-gray-200 bg-gray-50 py-1.5 pl-7 pr-2 text-xs focus:border-orange-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-100'
          />
        </form>
        {children.map(child => (
          <Link
            key={child.key}
            href={child.href as never}
            onClick={onNavigate}
            aria-current={child.isActive ? "page" : undefined}
            className={`block px-2 py-2 rounded-lg text-sm transition-all duration-200 ${
              child.isActive ? linkActive : linkIdle
            }`}
          >
            <span className='line-clamp-2'>{child.label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

/** Isolates useSearchParams so the rest of the sidebar never bails out of static rendering. */
function ProductsGroupWithParams(props: { item: NavGroupItem; pathname: string; onNavigate?: () => void }) {
  const searchParams = useSearchParams();
  return (
    <ProductsGroup
      {...props}
      tab={searchParams.get(CATALOG_TAB_PARAM)}
      activeCategory={searchParams.get(PRODUCT_CATEGORY_PARAM)}
    />
  );
}

/** A few instructors and writers, each linking to their creator page. */
function FeaturedCreators({ onNavigate }: { onNavigate?: () => void }) {
  const creators = usePublicCreators(FEATURED_CREATOR_COUNT);

  if (creators === null) {
    return (
      <div className='ml-4 pl-3 border-l border-gray-200 space-y-2 py-1'>
        {Array.from({ length: FEATURED_CREATOR_COUNT }, (_, i) => (
          <div
            key={i}
            className='h-7 rounded-lg bg-gray-100 animate-pulse'
          />
        ))}
      </div>
    );
  }
  if (creators.length === 0) return null;

  return (
    <ul className='ml-4 pl-3 border-l border-gray-200 space-y-0.5 py-1'>
      {creators.map(creator => (
        <li key={creator.id}>
          <Link
            href={creatorHref(creator) as never}
            onClick={onNavigate}
            className={`flex items-center gap-2 px-1.5 py-1.5 rounded-lg text-xs ${linkIdle}`}
          >
            {creator.avatarUrl ? (
              <Image
                src={creator.avatarUrl}
                alt=''
                width={24}
                height={24}
                className='w-6 h-6 rounded-full object-cover shrink-0'
              />
            ) : (
              <span className='w-6 h-6 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-[10px] font-bold shrink-0'>
                {creator.displayName.charAt(0).toUpperCase()}
              </span>
            )}
            <span className='truncate'>{creator.displayName}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function LeftSidebar({ isOpen = false, onClose }: LeftSidebarProps) {
  const pathname = usePathname();

  // Mobile/tablet drawer: close on Escape and lock background scroll while open.
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose?.();
    };
    const mq = window.matchMedia("(min-width: 1024px)");
    const prevOverflow = document.body.style.overflow;
    if (!mq.matches) document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [isOpen, onClose]);

  return (
    <>
      {/* Mobile/Tablet Overlay — above the fixed header */}
      {isOpen && (
        <div
          className='fixed inset-0 bg-black/50 z-55 lg:hidden'
          onClick={onClose}
          aria-hidden='true'
        />
      )}

      {/* Sidebar Container: full-height drawer below lg, sticky rail on desktop */}
      <aside
        aria-label='Main navigation'
        className={`
          fixed lg:sticky
          top-0 lg:top-(--site-header-h)
          left-0
          h-dvh lg:h-[calc(100dvh-var(--site-header-h))]
          w-72 max-w-[85vw] lg:w-48 shrink-0 lg:self-start
          bg-white
          border-r border-gray-200
          shadow-lg lg:shadow-none
          transition-transform duration-300 ease-in-out
          z-60 lg:z-10
          flex flex-col
          ${isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
        `}
      >
        {/* Mobile Header */}
        <div className='lg:hidden flex items-center justify-between px-4 py-3 border-b border-gray-100'>
          <span className='text-sm font-bold text-navy-deep'>Menu</span>
          <button
            onClick={onClose}
            className='p-2 hover:bg-gray-100 rounded-lg transition-colors'
            aria-label='Close sidebar'
          >
            <X className='w-5 h-5 text-navy' />
          </button>
        </div>

        {/* Scrollable Navigation */}
        <nav className='flex-1 overflow-y-auto overscroll-contain px-2 py-6 space-y-1'>
          {navItems.map(item => {
            if (item.enabled === false) return null;

            if ("group" in item) {
              return (
                <Suspense
                  key={item.group}
                  fallback={
                    <ProductsGroup
                      item={item}
                      pathname={pathname}
                      tab={null}
                      activeCategory={null}
                      onNavigate={onClose}
                    />
                  }
                >
                  <ProductsGroupWithParams
                    item={item}
                    pathname={pathname}
                    onNavigate={onClose}
                  />
                </Suspense>
              );
            }

            const Icon = item.icon;
            const isActive = pathname === item.href;

            return (
              <div key={item.href}>
                <Link
                  href={item.href as never}
                  onClick={onClose}
                  aria-current={isActive ? "page" : undefined}
                  className={`${linkBase} ${isActive ? linkActive : linkIdle}`}
                >
                  <Icon className={`w-5 h-5 shrink-0 ${isActive ? "text-orange-dark" : item.color}`} />
                  <span className='text-sm leading-snug flex-1'>{item.label}</span>
                  {item.badge && (
                    <span className='rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600'>
                      {item.badge}
                    </span>
                  )}
                </Link>
                {item.showFeaturedCreators && <FeaturedCreators onNavigate={onClose} />}
              </div>
            );
          })}
        </nav>

        {/* Social Footer - Sticky at bottom */}
        <div className='border-t border-gray-200 bg-white px-4 py-4'>
          <p className='text-xs text-muted mb-3 font-medium'>Follow Us</p>
          <div className='flex gap-3'>
            <a
              href='https://twitter.com'
              target='_blank'
              rel='noopener noreferrer'
              className='w-9 h-9 flex items-center justify-center rounded-full border border-gray-300 hover:border-sky-500 hover:text-sky-500 transition-all duration-200 hover:shadow-md'
              aria-label='Twitter'
            >
              <Twitter className='w-4 h-4' />
            </a>
            <a
              href='https://facebook.com'
              target='_blank'
              rel='noopener noreferrer'
              className='w-9 h-9 flex items-center justify-center rounded-full border border-gray-300 hover:border-blue-600 hover:text-blue-600 transition-all duration-200 hover:shadow-md'
              aria-label='Facebook'
            >
              <Facebook className='w-4 h-4' />
            </a>
            <a
              href='https://instagram.com'
              target='_blank'
              rel='noopener noreferrer'
              className='w-9 h-9 flex items-center justify-center rounded-full border border-gray-300 hover:border-pink-500 hover:text-pink-500 transition-all duration-200 hover:shadow-md'
              aria-label='Instagram'
            >
              <Instagram className='w-4 h-4' />
            </a>
          </div>
        </div>
      </aside>
    </>
  );
}
