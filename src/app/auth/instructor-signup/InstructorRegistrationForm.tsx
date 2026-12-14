"use client";

import Logo from "@/components/shared/header/Logo.tsx";
import {
  AlertCircle,
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  GraduationCap,
  Home,
  LayoutGrid,
  LogIn,
  User,
  Wrench,
} from "lucide-react";
import { useRouter } from "next/navigation";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useSessionContext } from "../../contexts/SessionContext.tsx";
import { ASK_AT_SIGNUP, loadCreatorDraft, saveCreatorDraft } from "./creatorDraft.ts";
import CreatorStepAuthor from "./CreatorStepAuthor.tsx";
import CreatorStepMaker from "./CreatorStepMaker.tsx";
import CreatorStepSpecialties from "./CreatorStepSpecialties.tsx";
import InstructorStep0 from "./InstructorStep0.tsx";
import InstructorStep1 from "./InstructorStep1.tsx";
import InstructorStep2 from "./InstructorStep2.tsx";
import InstructorStep3 from "./InstructorStep3.tsx";
import InstructorStep4 from "./InstructorStep4.tsx";

export type CreatorSpecialty = "INSTRUCTOR" | "AUTHOR" | "MAKER";

export interface PublishedWork {
  title: string;
  publisher: string;
  year: string;
  link: string;
}

export interface FormData {
  specialties: CreatorSpecialty[];
  author: {
    penName: string;
    genres: string[];
    publishedWorks: PublishedWork[];
    writingSample: string;
  };
  maker: {
    whatYouMake: string;
    category: string;
    samplePhotos: string[];
    source: "" | "OWN" | "RESELL";
  };
  headline: string;
  slug: string;
  displayName: string;
  profileImage: string | null;
  DOB: string;
  gender: string;
  nationality: string;
  phoneNumber: string;
  email: string;
  password: string | undefined;
  address: string;
  city: string;
  qualifications: string;
  experience: number;
  expertise: string;
  currentOrg: string;
  proposedCourseCategory: string;
  courseLevel: string;
  courseType: string;
  demoVideo: string | undefined;
  teachingExperience: number;
  prevTeachingApproach: string;
  language: string;
  bio: string;
  skills: string[];
  website: string;
  socialAccount: { platform: string; url: string }[];
}

export const InstructorRegistrationForm = ({ embedded = false }: { embedded?: boolean }) => {
  const { user } = useSessionContext();
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [apiResponse, setApiResponse] = useState<{
    status: "" | "Success" | "Error";
    message: string;
  }>({ status: "", message: "" });
  const [instructorData, setInstructorData] = useState<FormData>({
    specialties: [],
    author: { penName: "", genres: [], publishedWorks: [], writingSample: "" },
    maker: { whatYouMake: "", category: "", samplePhotos: [], source: "" },
    headline: "",
    slug: "",
    displayName: "",
    profileImage: null,
    DOB: "",
    gender: "",
    nationality: "",
    phoneNumber: "",
    email: "",
    password: undefined,
    address: "",
    city: "",
    qualifications: "",
    experience: 0,
    expertise: "",
    currentOrg: "",
    proposedCourseCategory: "",
    courseLevel: "",
    courseType: "",
    demoVideo: undefined,
    teachingExperience: 0,
    prevTeachingApproach: "",
    language: "",
    bio: "",
    skills: [],
    website: "",
    socialAccount: [],
  });

  useEffect(() => {
    if (user?.role?.includes("INSTRUCTOR")) {
      router.push("/dashboard/instructor/settings");
    }
    if (user?.email) {
      setInstructorData(prev => ({ ...prev, email: user?.email }));
    }
  }, [user, router]);

  // Restore an unfinished application from this browser once, then keep saving it.
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    const draft = loadCreatorDraft();
    if (draft) {
      setInstructorData(prev => ({
        ...prev,
        ...draft.data,
        email: prev.email || draft.data.email || "",
        password: undefined,
      }));
      // A new account must type its password again, so it restarts on the first step.
      setCurrentStep(user?.email ? draft.step : 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (restored.current && apiResponse.status !== "Success") {
      saveCreatorDraft(instructorData, currentStep);
    }
  }, [instructorData, currentStep, apiResponse.status]);

  type StepKey = "account" | "specialties" | "personal" | "professional" | "course" | "author" | "maker" | "profile";
  const isLoggedIn = Boolean(user?.email);
  const STEPS = useMemo(() => {
    const all: { key: StepKey; title: string; icon: typeof LogIn; show: boolean }[] = [
      { key: "account", title: "Account", icon: LogIn, show: !isLoggedIn },
      { key: "specialties", title: "Create", icon: LayoutGrid, show: true },
      { key: "personal", title: "About you", icon: User, show: true },
      { key: "professional", title: "Expertise", icon: Briefcase, show: true },
      { key: "course", title: "Courses", icon: GraduationCap, show: instructorData.specialties.includes("INSTRUCTOR") },
      { key: "author", title: "Books", icon: BookOpen, show: ASK_AT_SIGNUP.AUTHOR && instructorData.specialties.includes("AUTHOR") },
      { key: "maker", title: "Tools", icon: Wrench, show: ASK_AT_SIGNUP.MAKER && instructorData.specialties.includes("MAKER") },
      { key: "profile", title: "Profile", icon: Award, show: true },
    ];
    return all.filter(step => step.show).map((step, number) => ({ ...step, number }));
  }, [isLoggedIn, instructorData.specialties]);

  const safeStep = Math.min(currentStep, STEPS.length - 1);
  const activeKey = STEPS[safeStep]?.key;
  const progressPercent = STEPS.length > 1 ? (safeStep / (STEPS.length - 1)) * 100 : 0;

  const StatusMessage = () => {
    if (!apiResponse.status) return null;

    return apiResponse.status === "Success" ? (
      <div className='mb-5 flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3'>
        <CheckCircle2 className='h-4 w-4 shrink-0 text-green-600' />
        <p className='text-xs font-semibold text-green-700'>Application submitted successfully!</p>
      </div>
    ) : (
      <div className='mb-5 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3'>
        <AlertCircle className='h-4 w-4 shrink-0 text-red-500' />
        <p className='text-xs font-semibold text-red-600'>{apiResponse.message}</p>
      </div>
    );
  };

  return (
    <section className={embedded ? 'w-full min-w-0' : 'min-h-screen w-screen overflow-x-hidden overflow-y-auto bg-[#F8F9FC]'}>
      {/* ── Top Navigation Bar ── */}
      {!embedded && <nav className='sticky top-0 z-50 border-b border-gray-200 bg-white shadow-sm'>
        <div className='mx-auto flex max-w-5xl items-center justify-between px-6 py-3'>
          {/* Brand — mirrors AloSkill logo style */}
          <Logo />
          {/* <button
            type='button'
            onClick={() => router.push("/")}
            className='flex items-center gap-2 transition-opacity hover:opacity-80'
          >
            <div className='flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500 shadow shadow-orange-200'>
              <span className='text-sm font-extrabold italic text-white'>A</span>
            </div>
            <span className='text-base font-extrabold text-gray-900'>
              আলো <span className='text-orange-500'>স্কিল</span>
            </span>
          </button> */}

          {/* Center label */}
          <span className='hidden text-sm font-medium text-gray-400 sm:block'>
            Creator Application
          </span>

          {/* Return Home button */}
          <button
            type='button'
            onClick={() => router.push("/")}
            className='group flex items-center gap-1.5 rounded-lg border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-600 transition-all hover:border-orange-300 hover:bg-orange-100'
          >
            <Home className='h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5' />
            Return Home
          </button>
        </div>
      </nav>}

      <div className={embedded ? 'mx-auto w-full max-w-3xl pb-10' : 'mx-auto w-full max-w-3xl px-4 pb-24 pt-8'}>
        {/* ── Page Header ── */}
        <div className='mb-8 text-center'>
          <div className='mb-3 inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-3.5 py-1'>
            <div className='h-1.5 w-1.5 rounded-full bg-orange-500' />
            <span className='text-xs font-semibold text-orange-600'>
              Teach, write or sell on Aloskill
            </span>
          </div>
          <h1 className='mb-2 text-[26px] font-extrabold tracking-tight text-gray-900'>
            Become a <span className='text-orange-500'>Creator</span>
          </h1>
          <p className='text-sm text-gray-500'>
            One profile for your courses, books and tools, seen by learners across Bangladesh
          </p>
        </div>

        {/* ── Main Form Card ── */}
        <div className='overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl shadow-gray-100/80'>
          {/* ── Stepper Header ── */}
          <div className='border-b border-gray-100 bg-gradient-to-br from-orange-50 via-white to-amber-50 px-6 pb-4 pt-5'>
            {/* Step circles + connectors */}
            <div className='mb-4 flex items-center justify-between'>
              {STEPS.map((step, index) => (
                <React.Fragment key={step.number}>
                  <div className='flex flex-col items-center gap-1.5'>
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-full border-2 transition-all duration-300 ${
                        safeStep > step.number
                          ? "border-green-400 bg-green-400 text-white shadow-md shadow-green-100"
                          : safeStep === step.number
                            ? "border-orange-500 bg-orange-500 text-white shadow-md shadow-orange-200"
                            : "border-gray-200 bg-white text-gray-300"
                      }`}
                    >
                      {safeStep > step.number ? (
                        <CheckCircle2 className='h-4 w-4' />
                      ) : (
                        <step.icon className='h-4 w-4' />
                      )}
                    </div>
                    <span
                      className={`hidden text-[10px] font-semibold tracking-wide sm:block ${
                        safeStep > step.number
                          ? "text-green-500"
                          : safeStep === step.number
                            ? "text-orange-500"
                            : "text-gray-300"
                      }`}
                    >
                      {step.title}
                    </span>
                  </div>

                  {index < STEPS.length - 1 && (
                    <div className='relative mx-2 h-0.5 flex-1 overflow-hidden rounded-full bg-gray-200'>
                      <div
                        className='absolute inset-y-0 left-0 rounded-full bg-orange-400 transition-all duration-500'
                        style={{
                          width:
                            safeStep > step.number
                              ? "100%"
                              : safeStep === step.number
                                ? "50%"
                                : "0%",
                        }}
                      />
                    </div>
                  )}
                </React.Fragment>
              ))}
            </div>

            {/* Overall progress bar */}
            <div className='flex items-center gap-3'>
              <div className='relative h-1.5 flex-1 overflow-hidden rounded-full bg-gray-100'>
                <div
                  className='absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-orange-400 to-orange-500 transition-all duration-500'
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <span className='min-w-[2.5rem] text-right text-[11px] font-bold tabular-nums text-gray-400'>
                {Math.round(progressPercent)}%
              </span>
            </div>
          </div>

          {/* ── Step Content ── */}
          <div className='p-6 sm:p-8'>
            <StatusMessage />

            {activeKey === "account" && (
              <InstructorStep0
                currentStep={safeStep}
                setCurrentStep={setCurrentStep}
                instructorData={instructorData}
                setInstructorData={setInstructorData}
              />
            )}
            {activeKey === "specialties" && (
              <CreatorStepSpecialties
                currentStep={safeStep}
                setCurrentStep={setCurrentStep}
                instructorData={instructorData}
                setInstructorData={setInstructorData}
              />
            )}
            {activeKey === "personal" && (
              <InstructorStep1
                currentStep={safeStep}
                setCurrentStep={setCurrentStep}
                instructorData={instructorData}
                setInstructorData={setInstructorData}
              />
            )}
            {activeKey === "professional" && (
              <InstructorStep2
                currentStep={safeStep}
                setCurrentStep={setCurrentStep}
                instructorData={instructorData}
                setInstructorData={setInstructorData}
              />
            )}
            {activeKey === "course" && (
              <InstructorStep3
                currentStep={safeStep}
                setCurrentStep={setCurrentStep}
                instructorData={instructorData}
                setInstructorData={setInstructorData}
              />
            )}
            {activeKey === "author" && (
              <CreatorStepAuthor
                currentStep={safeStep}
                setCurrentStep={setCurrentStep}
                instructorData={instructorData}
                setInstructorData={setInstructorData}
              />
            )}
            {activeKey === "maker" && (
              <CreatorStepMaker
                currentStep={safeStep}
                setCurrentStep={setCurrentStep}
                instructorData={instructorData}
                setInstructorData={setInstructorData}
              />
            )}
            {activeKey === "profile" && (
              <InstructorStep4
                currentStep={safeStep}
                setCurrentStep={setCurrentStep}
                instructorData={instructorData}
                setInstructorData={setInstructorData}
                setApiResponse={setApiResponse}
              />
            )}
          </div>

          {/* ── Card Footer ── */}
          <div className='flex items-center justify-between border-t border-gray-100 bg-gray-50 px-6 py-3'>
            <p className='text-[11px] text-gray-400'>
              Step <span className='font-semibold text-gray-600'>{safeStep + 1}</span> of{" "}
              <span className='font-semibold text-gray-600'>{STEPS.length}</span>
            </p>
            <p className='text-[11px] text-gray-400'>🔒 Your data is securely encrypted</p>
          </div>
        </div>

        {/* Bottom trust note */}
        <p className='mt-5 text-center text-xs text-gray-400'>
          By submitting, you agree to AloSkill&apos;s{" "}
          <span className='cursor-pointer font-medium text-orange-500 hover:underline'>
            Terms of Service
          </span>{" "}
          and{" "}
          <span className='cursor-pointer font-medium text-orange-500 hover:underline'>
            Privacy Policy
          </span>
        </p>
      </div>
    </section>
  );
};

export default InstructorRegistrationForm;
