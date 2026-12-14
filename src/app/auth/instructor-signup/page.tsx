import PublicShell from "@/components/shared/layout/PublicShell";
import InstructorRegistrationForm from "./InstructorRegistrationForm";

export type { FormData } from "./InstructorRegistrationForm";

/** Uses the shared site header and left menu instead of the form's own top bar. */
export default function InstructorSignupPage() {
  return (
    <PublicShell>
      <div className='px-4 pt-8 pb-16'>
        <InstructorRegistrationForm embedded />
      </div>
    </PublicShell>
  );
}
