import { openGoogleSignupTicket } from "@/lib/auth/googleSignupTicket";
import Link from "next/link";
import GoogleCompleteForm from "./GoogleCompleteForm";

export const metadata = {
  title: "Complete your sign-up | Aloskill",
  robots: { index: false, follow: false },
};

// The ticket is encrypted and only readable on the server; never cache this page.
export const dynamic = "force-dynamic";

export default async function GoogleCompletePage({
  searchParams,
}: {
  searchParams: Promise<{ ticket?: string | string[] }>;
}) {
  const { ticket: rawTicket } = await searchParams;
  const ticket = typeof rawTicket === "string" ? rawTicket : undefined;
  const data = openGoogleSignupTicket(ticket);

  return (
    <div className='min-h-screen bg-linear-to-br from-slate-50 via-blue-50 to-indigo-50 flex items-center justify-center p-4'>
      <div className='w-full max-w-md rounded-2xl border border-gray-100 bg-white p-6 shadow-xl sm:p-8'>
        {data && ticket ? (
          <GoogleCompleteForm
            ticket={ticket}
            email={data.email}
            name={data.name}
            picture={data.picture}
          />
        ) : (
          <div className='space-y-4 text-center'>
            <h1 className='text-xl font-bold text-navy'>This link has expired</h1>
            <p className='text-sm text-gray-600'>
              For your security, Google sign-up links are valid for 15 minutes. Please continue with
              Google again.
            </p>
            <Link
              href='/auth/signin'
              className='inline-flex rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600'
            >
              Back to sign in
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
