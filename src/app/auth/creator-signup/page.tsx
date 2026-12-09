import type { Metadata } from "next";
import InstructorRegistrationForm from "../instructor-signup/InstructorRegistrationForm";

export const metadata: Metadata = {
  title: "Become a creator",
  description: "Teach courses, publish books or sell tools on Aloskill. One application, one public profile.",
};

export default function CreatorSignupPage() {
  return <InstructorRegistrationForm />;
}
