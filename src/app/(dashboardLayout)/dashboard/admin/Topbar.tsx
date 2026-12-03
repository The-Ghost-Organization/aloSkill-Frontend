"use client";

import { Bell, ChevronRight, Menu, Settings } from "lucide-react";
import { usePathname } from "next/navigation";
import { Avatar } from "./Components";

const PAGE_LABELS: Record<string, string> = {
  "": "Dashboard",
  dashboard: "Dashboard",
  students: "Student Management",
  instructors: "Instructor Management",
  courses: "Course Management",
  books: "Books & Products",
  financial: "Financial Management",
  reviews: "Reviews & Ratings",
  badges: "Badges & Ranking",
  coupons: "Coupons & Discounts",
  approvals: "Approval Workflow",
  cms: "CMS / Content",
  analytics: "Analytics & Reports",
  notifications: "Notifications",
  security: "Security & Control",
  settings: "Platform Settings",
  gamification: "Gamification",
};

export default function Topbar({ onMenuClick }: { onMenuClick?: () => void }) {
  const pathname = usePathname();
  const pageId = pathname === "/" ? "" : pathname.replace("/", "");
  const pageLabel = PAGE_LABELS[pageId] || "Dashboard";

  return (
    <header className='h-16 bg-navy-deep border-b border-navy-border flex items-center px-6 gap-4 sticky top-0 z-20'>
      {/* Mobile menu button */}
      <button
        onClick={onMenuClick}
        className='lg:hidden flex items-center justify-center bg-transparent border-none cursor-pointer text-soft p-1'
      >
        <Menu size={20} />
      </button>

      {/* Breadcrumb */}
      <div className='flex items-center gap-2'>
        <span className='text-soft text-sm'>AloSkill</span>
        <ChevronRight
          size={14}
          color='#3d5a80'
        />
        <span className='text-text text-sm font-semibold'>{pageLabel}</span>
      </div>

      {/* Live indicator */}
      <div className='flex items-center gap-2 ml-4'>
        {/* pulseDot — bg + glow shadow + pulse animation via Tailwind */}
        <div className='w-2 h-2 rounded-full bg-[#00e5a0] shadow-[0_0_8px_#00e5a0] animate-pulse' />
        <span className='hidden sm:block text-xs text-soft font-sans uppercase tracking-widest'>
          LIVE
        </span>
      </div>

      <div className='flex-1' />

      {/* Actions */}
      <div className='flex gap-2'>
        {/* Bell */}
        <div className='relative w-[38px] h-[38px] rounded-[9px] border border-navy-border bg-navy-deep flex items-center justify-center cursor-pointer text-soft flex-shrink-0 transition-all duration-[180ms] hover:border-navy-hover hover:text-soft'>
          <Bell size={16} />
          {/* notification dot */}
          <div className='absolute top-2 right-2 w-[7px] h-[7px] rounded-full bg-orange border-2 border-navy-deep' />
        </div>

        {/* Settings */}
        <div className='hidden sm:flex w-[38px] h-[38px] rounded-[9px] border border-navy-border bg-navy-deep items-center justify-center cursor-pointer text-soft flex-shrink-0 transition-all duration-[180ms] hover:border-navy-hover hover:text-soft'>
          <Settings size={16} />
        </div>

        {/* Divider */}
        <div className='hidden sm:block w-px bg-navy-border h-7 self-center' />

        {/* Avatar + name */}
        <div className='hidden sm:flex items-center gap-2'>
          <Avatar
            name='Super Admin'
            size={32}
            gradient='135deg, #da7c36, #d15100'
          />
          <div className='hidden md:block'>
            <div className='text-xs font-semibold text-text leading-tight'>
              Super Admin
            </div>
            <div className='text-xs text-soft font-sans uppercase tracking-widest'>
              OWNER
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
