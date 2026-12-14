import PublicShell from "@/components/shared/layout/PublicShell";
import type { Metadata } from "next";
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
      </div>
    </PublicShell>
  );
}
