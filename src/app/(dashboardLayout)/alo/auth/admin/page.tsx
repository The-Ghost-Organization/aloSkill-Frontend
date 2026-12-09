import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { safeAdminCallbackUrl } from "@/lib/auth/adminLogin";
import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import AdminLoginForm from "./AdminLoginForm";

export const metadata: Metadata = {
  title: "Admin sign in",
  // Keep the staff sign-in out of search results.
  robots: { index: false, follow: false, nocache: true },
};

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function AdminLoginPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const callbackUrl = safeAdminCallbackUrl(first(params["callbackUrl"]));
  const reason = first(params["reason"]);

  const session = await getServerSession(authOptions);
  const roles: string[] = ([] as string[]).concat(session?.user?.role ?? []);
  const isAdmin = roles.includes("ADMIN");

  // Already signed in as an admin with a working session: skip the form.
  if (isAdmin && !session?.error) {
    redirect(callbackUrl);
  }

  return (
    <AdminLoginForm
      callbackUrl={callbackUrl}
      sessionExpired={reason === "expired" || (isAdmin && !!session?.error)}
      signedInAsOther={!!session?.user && !isAdmin ? (session.user.email ?? "another account") : null}
    />
  );
}
