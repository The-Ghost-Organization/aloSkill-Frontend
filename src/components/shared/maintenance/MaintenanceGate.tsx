"use client";

import { useSession } from "next-auth/react";
import { usePathname } from "next/navigation";
import { useSiteSettings } from "@/lib/site-settings/SiteSettingsContext";

/** Paths that stay reachable during maintenance so an admin can sign in and turn it off. */
const ALWAYS_OPEN = ["/alo/auth", "/dashboard/admin", "/api/"];

/**
 * Shows a maintenance screen to everyone except admins while maintenance mode
 * is on (Admin → Settings → Site status). The API enforces the same rule, so
 * this is only the friendly face of it.
 */
export default function MaintenanceGate({ children }: { children: React.ReactNode }) {
  const settings = useSiteSettings();
  const pathname = usePathname() ?? "/";
  const { data: session, status } = useSession();

  if (!settings.maintenanceMode || ALWAYS_OPEN.some(prefix => pathname.startsWith(prefix))) {
    return <>{children}</>;
  }
  const roles = (session?.user as { role?: string[] } | undefined)?.role ?? [];
  if (roles.includes("ADMIN") || roles.includes("SUPERADMIN")) {
    return <>{children}</>;
  }
  // Avoid flashing the site before the session is known.
  if (status === "loading") {
    return <div className='min-h-screen bg-slate-50' aria-busy='true' />;
  }

  return (
    <div className='flex min-h-screen items-center justify-center bg-slate-50 px-4'>
      <div className='w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm'>
        <p className='text-sm font-semibold uppercase tracking-widest text-orange-600'>
          Scheduled maintenance
        </p>
        <h1 className='mt-3 text-2xl font-bold text-slate-900'>
          {settings.platformName} will be back soon
        </h1>
        <p className='mt-3 text-sm leading-6 text-slate-600'>
          {settings.maintenanceMessage ??
            "We are making improvements. Please check back in a little while."}
        </p>
        {settings.contactEmail && (
          <p className='mt-6 text-xs text-slate-500'>
            Need help? Email{" "}
            <a className='font-medium text-orange-600 underline' href={`mailto:${settings.contactEmail}`}>
              {settings.contactEmail}
            </a>
          </p>
        )}
      </div>
    </div>
  );
}
