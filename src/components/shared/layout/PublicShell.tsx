"use client";

import FooterSimple from "@/components/shared/footer/FooterSimple.tsx";
import AnnouncementBar from "@/components/shared/header/AnnouncementBar";
import NavBar from "@/components/shared/header/NavBar";
import LeftSidebar from "@/components/shared/sidebars/LeftSidebar";
import RightSidebar from "@/components/shared/sidebars/RightSidebar";
import WhatsAppQuickContact from "@/components/shared/WhatsAppQuickContact.tsx";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

interface PublicShellProps {
  children: ReactNode;
  /** Show the right promo rail (xl screens). Homepage-style pages only. */
  showRightSidebar?: boolean;
}

/**
 * The one public layout: announcement bar + NavBar on top, left menu on the
 * side, footer below. Every public route group renders through this so the
 * header and menu look and behave the same everywhere.
 *
 * The header is `sticky`, not `fixed`, so it takes up its own space in the
 * page and can never cover content, whatever its height on a given screen.
 * Its live height is published as `--site-header-h` for anything that sticks
 * below it (the left rail, the right rail, page-level sticky panels).
 */
export default function PublicShell({ children, showRightSidebar = false }: PublicShellProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const headerRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname() ?? "/";

  const toggleSidebar = useCallback(() => setIsSidebarOpen(prev => !prev), []);
  const closeSidebar = useCallback(() => setIsSidebarOpen(false), []);

  // Close the mobile drawer after any navigation.
  useEffect(() => {
    setIsSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const root = document.documentElement;
    const publish = () => root.style.setProperty("--site-header-h", `${header.offsetHeight}px`);
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  return (
    <div className='min-h-screen flex flex-col bg-gray-50'>
      <div
        ref={headerRef}
        className='sticky top-0 z-50 w-full bg-white/95 backdrop-blur-md border-b border-gray-200 shadow-sm'
      >
        <AnnouncementBar />
        <NavBar onMenuToggle={toggleSidebar} />
      </div>

      <div className='flex flex-1'>
        <LeftSidebar
          isOpen={isSidebarOpen}
          onClose={closeSidebar}
        />
        <main className='flex-1 min-w-0'>{children}</main>
        {showRightSidebar && <RightSidebar />}
      </div>

      <FooterSimple />
      <WhatsAppQuickContact />
    </div>
  );
}
