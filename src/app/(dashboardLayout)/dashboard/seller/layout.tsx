"use client";

import NotificationCenter from "@/components/realtime/NotificationCenter";
import {
  BarChart3,
  ChevronRight,
  Clock3,
  DollarSign,
  Layers,
  LogOut,
  Menu,
  Package,
  Receipt,
  Settings,
  ShieldAlert,
  Store,
  Tag,
  Wallet,
  X,
} from "lucide-react";
import { signOut, useSession } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { SellerShopProvider, useSellerShop } from "./SellerShopContext";

const navItems = [
  { icon: BarChart3, label: "Dashboard", path: "/dashboard/seller" },
  { icon: Package, label: "My Products", path: "/dashboard/seller/products" },
  { icon: Layers, label: "Combo Offers", path: "/dashboard/seller/combos" },
  { icon: Tag, label: "Coupons", path: "/dashboard/seller/coupons" },
  { icon: Receipt, label: "Sales", path: "/dashboard/seller/sales" },
  { icon: DollarSign, label: "Earnings", path: "/dashboard/seller/earnings" },
  { icon: Wallet, label: "Payouts", path: "/dashboard/seller/payouts" },
  { icon: Settings, label: "Shop Settings", path: "/dashboard/seller/settings" },
] as const;

const isActive = (path: string, pathname: string) =>
  path === "/dashboard/seller" ? pathname === path : pathname === path || pathname.startsWith(`${path}/`);

function Navigation({ pathname }: { pathname: string }) {
  return (
    <nav aria-label='Seller navigation' className='min-h-0 flex-1 space-y-1.5 overflow-y-auto px-4 pb-4'>
      {navItems.map(item => {
        const active = isActive(item.path, pathname);
        return (
          <Link
            key={item.path}
            href={item.path}
            aria-current={active ? "page" : undefined}
            className={`group flex w-full items-center justify-between rounded-xl px-3.5 py-3 text-sm font-medium transition-all duration-200 ${
              active
                ? "bg-orange-500 text-white shadow-lg shadow-orange-950/20"
                : "text-slate-400 hover:bg-white/[0.06] hover:text-white"
            }`}
          >
            <span className='flex items-center gap-3'>
              <item.icon
                className={`h-[18px] w-[18px] shrink-0 ${active ? "text-white" : "text-slate-500 group-hover:text-slate-300"}`}
              />
              {item.label}
            </span>
            {active ? <ChevronRight className='h-4 w-4 text-white/75' /> : null}
          </Link>
        );
      })}
    </nav>
  );
}

/** Tells the seller what they can do while the shop is not approved or is suspended. */
function ShopBanner() {
  const { shop } = useSellerShop();
  if (!shop || shop.canSell) return null;
  if (shop.suspended) {
    return (
      <div className='mb-5 flex gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800'>
        <ShieldAlert className='h-5 w-5 shrink-0' />
        <div>
          <p className='font-semibold'>Your shop is suspended</p>
          <p className='mt-0.5'>
            Your products, combos and coupons are hidden from buyers.{" "}
            {shop.suspendReason ? `Reason: ${shop.suspendReason}. ` : ""}Please contact Aloskill support.
          </p>
        </div>
      </div>
    );
  }
  if (shop.status === "REJECTED") {
    return (
      <div className='mb-5 flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900'>
        <ShieldAlert className='h-5 w-5 shrink-0' />
        <div>
          <p className='font-semibold'>Your shop application was not approved</p>
          <p className='mt-0.5'>
            {shop.reviewNote ? `Reason: ${shop.reviewNote}. ` : ""}Update your details in{" "}
            <Link href='/dashboard/seller/settings' className='font-semibold underline'>
              Shop settings
            </Link>{" "}
            and it goes back to Aloskill for review.
          </p>
        </div>
      </div>
    );
  }
  return (
    <div className='mb-5 flex gap-3 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900'>
      <Clock3 className='h-5 w-5 shrink-0' />
      <div>
        <p className='font-semibold'>Aloskill is reviewing your shop</p>
        <p className='mt-0.5'>
          You can add products as drafts now. Once your shop is approved you can send them for review and create
          combos and coupons.
        </p>
      </div>
    </div>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { shop } = useSellerShop();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => setMobileOpen(false), [pathname]);

  const currentPage = navItems.find(item => isActive(item.path, pathname))?.label ?? "Seller";
  const name = shop?.displayName || session?.user?.name || "My shop";
  const email = session?.user?.email || "";

  const brand = (
    <Link href='/' className='flex items-center gap-3 rounded-2xl px-2 py-1'>
      <span className='flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500 shadow-lg shadow-orange-950/20'>
        <Store className='h-5 w-5' />
      </span>
      <span>
        <span className='block text-lg font-bold tracking-tight'>AloSkill</span>
        <span className='block text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400'>Seller Center</span>
      </span>
    </Link>
  );

  const profile = (
    <div className='m-4 shrink-0 rounded-2xl border border-white/[0.08] bg-white/[0.04] p-3'>
      <div className='flex items-center gap-3 p-1'>
        <div className='flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-orange-500/15 text-orange-300 ring-1 ring-white/10'>
          {shop?.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shop.logoUrl} alt='' className='h-full w-full object-cover' />
          ) : (
            <Store className='h-5 w-5' />
          )}
        </div>
        <div className='min-w-0 flex-1'>
          <p className='truncate text-sm font-semibold text-white'>{name}</p>
          <p className='truncate text-xs text-slate-500'>Educational tools seller</p>
        </div>
      </div>
      {email ? <p className='mt-2 truncate px-1 text-[11px] text-slate-600'>{email}</p> : null}
      <button
        type='button'
        onClick={() => void signOut({ callbackUrl: "/" })}
        className='mt-3 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-400 transition hover:bg-white/[0.06] hover:text-white'
      >
        <LogOut className='h-4 w-4' />
        Sign Out
      </button>
    </div>
  );

  return (
    <div className='min-h-screen w-full bg-[#F7F8FC] text-navy lg:flex'>
      <aside className='hidden min-h-0 overflow-hidden border-r border-white/10 bg-[#111827] text-white lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-72 lg:flex-col'>
        <div className='shrink-0 px-5 pb-6 pt-6'>{brand}</div>
        <Navigation pathname={pathname} />
        {profile}
      </aside>

      {mobileOpen ? (
        <>
          <button
            type='button'
            aria-label='Close navigation overlay'
            className='fixed inset-0 z-40 bg-slate-950/45 backdrop-blur-[2px] lg:hidden'
            onClick={() => setMobileOpen(false)}
          />
          <aside className='fixed inset-y-0 left-0 z-50 flex min-h-0 w-[86%] max-w-80 flex-col overflow-hidden bg-[#111827] text-white shadow-2xl lg:hidden'>
            <div className='flex shrink-0 items-center justify-between px-5 pb-5 pt-5'>
              {brand}
              <button
                type='button'
                onClick={() => setMobileOpen(false)}
                className='flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.06] text-slate-300 hover:bg-white/10 hover:text-white'
                aria-label='Close navigation'
              >
                <X className='h-5 w-5' />
              </button>
            </div>
            <Navigation pathname={pathname} />
            {profile}
          </aside>
        </>
      ) : null}

      <main className='min-w-0 flex-1 lg:ml-72'>
        <header className='sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 px-4 py-3 backdrop-blur-xl sm:px-6 lg:px-8'>
          <div className='mx-auto flex max-w-[1600px] items-center justify-between gap-4'>
            <div className='flex min-w-0 items-center gap-3'>
              <button
                type='button'
                onClick={() => setMobileOpen(true)}
                className='flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 lg:hidden'
                aria-label='Open navigation'
              >
                <Menu className='h-5 w-5' />
              </button>
              <div className='min-w-0'>
                <p className='text-[10px] font-semibold uppercase tracking-[0.16em] text-orange-500 sm:text-[11px]'>
                  Seller Center
                </p>
                <h1 className='truncate text-lg font-bold tracking-tight text-slate-900 sm:text-xl'>{currentPage}</h1>
              </div>
            </div>
            <NotificationCenter />
          </div>
        </header>
        <div className='mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-8'>
          <ShopBanner />
          <Suspense fallback={<div className='h-72 animate-pulse rounded-2xl border border-slate-200 bg-white' />}>
            {children}
          </Suspense>
        </div>
      </main>
    </div>
  );
}

export default function SellerLayout({ children }: { children: ReactNode }) {
  return (
    <SellerShopProvider>
      <Shell>{children}</Shell>
    </SellerShopProvider>
  );
}
