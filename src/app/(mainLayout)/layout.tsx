import PublicShell from "@/components/shared/layout/PublicShell";

/** Homepage-style pages: shared header + left menu, plus the right promo rail on xl screens. */
export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <PublicShell showRightSidebar>
      <div className='container mx-auto py-6'>{children}</div>
    </PublicShell>
  );
}
