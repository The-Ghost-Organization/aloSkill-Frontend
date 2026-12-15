import PublicShell from "@/components/shared/layout/PublicShell";
import type { Metadata } from "next";
import Link from "next/link";
import InstructorRegistrationForm from "../instructor-signup/InstructorRegistrationForm";

export const metadata: Metadata = {
  title: "Become a creator",
  description: "Teach courses, publish books or sell tools on Aloskill. One application, one public profile.",
};

/** Uses the shared site header and left menu instead of the form's own top bar. */
export default function CreatorSignupPage() {
  return (
    <PublicShell>
      <div className='px-4 pt-8 pb-16'>
        <InstructorRegistrationForm embedded />
        <p className='mx-auto mt-6 max-w-3xl text-center text-sm text-slate-500'>
          A shop or supplier of books, stationery, toys or learning tools?{" "}
          <Link href='/auth/seller-signup' className='font-semibold text-orange-600 hover:underline'>
            Join as an educational tools seller
          </Link>
        </p>
      </div>
    </PublicShell>
  );
}
