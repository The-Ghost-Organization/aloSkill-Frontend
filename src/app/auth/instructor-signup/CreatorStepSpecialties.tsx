"use client";

import { BookOpen, Check, GraduationCap, Wrench } from "lucide-react";
import { useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { ErrorMsg, StepHeader } from "./creatorFormUi.tsx";
import InstructorRegistrationFooterAction from "./InstructorRegistrationFooterAction.tsx";
import type { CreatorSpecialty, FormData } from "./InstructorRegistrationForm.tsx";

export const SPECIALTY_OPTIONS: {
  value: CreatorSpecialty;
  title: string;
  description: string;
  adds: string;
  icon: typeof BookOpen;
}[] = [
  {
    value: "INSTRUCTOR",
    title: "Courses",
    description: "Teach video or live courses.",
    adds: "Asks about your course category, level and a demo video.",
    icon: GraduationCap,
  },
  {
    value: "AUTHOR",
    title: "Books",
    description: "Publish e-books or printed books.",
    adds: "Add your books from your dashboard after you join.",
    icon: BookOpen,
  },
  {
    value: "MAKER",
    title: "Tools and products",
    description: "Sell tools, kits and other products.",
    adds: "Add your tools and products from your dashboard after you join.",
    icon: Wrench,
  },
];

const CreatorStepSpecialties = ({
  currentStep,
  setCurrentStep,
  instructorData,
  setInstructorData,
}: {
  currentStep: number;
  setCurrentStep: Dispatch<SetStateAction<number>>;
  instructorData: FormData;
  setInstructorData: Dispatch<SetStateAction<FormData>>;
}) => {
  const [error, setError] = useState("");
  const selected = instructorData.specialties;

  const toggle = (value: CreatorSpecialty) => {
    setError("");
    setInstructorData(prev => ({
      ...prev,
      specialties: prev.specialties.includes(value)
        ? prev.specialties.filter(item => item !== value)
        : [...prev.specialties, value],
    }));
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (selected.length === 0) {
      setError("Pick at least one thing you will create.");
      return;
    }
    setCurrentStep(currentStep + 1);
  };

  return (
    <form onSubmit={onSubmit} className='space-y-5'>
      <StepHeader
        title='What will you create on Aloskill?'
        subtitle='Pick all that apply. You can add more later from your settings.'
      />

      <fieldset className='grid grid-cols-1 gap-3 sm:grid-cols-3'>
        <legend className='sr-only'>What you will create</legend>
        {SPECIALTY_OPTIONS.map(option => {
          const isOn = selected.includes(option.value);
          const Icon = option.icon;
          return (
            <label
              key={option.value}
              className={`relative flex cursor-pointer flex-col gap-2 rounded-xl border-2 p-4 transition-all focus-within:ring-2 focus-within:ring-orange-400/40 ${
                isOn
                  ? "border-orange-500 bg-orange-50 shadow-sm shadow-orange-100"
                  : "border-gray-200 bg-white hover:border-orange-200"
              }`}
            >
              <input
                type='checkbox'
                className='sr-only'
                checked={isOn}
                onChange={() => toggle(option.value)}
              />
              <span className='flex items-center justify-between'>
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                    isOn ? "bg-orange-500 text-white" : "bg-gray-100 text-gray-500"
                  }`}
                >
                  <Icon className='h-4 w-4' aria-hidden='true' />
                </span>
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded border ${
                    isOn ? "border-orange-500 bg-orange-500 text-white" : "border-gray-300 bg-white"
                  }`}
                  aria-hidden='true'
                >
                  {isOn && <Check className='h-3.5 w-3.5' />}
                </span>
              </span>
              <span className='text-sm font-bold text-navy'>{option.title}</span>
              <span className='text-xs text-gray-600'>{option.description}</span>
              <span className='text-[11px] text-gray-400'>{option.adds}</span>
            </label>
          );
        })}
      </fieldset>
      <ErrorMsg msg={error} />

      <InstructorRegistrationFooterAction
        isSubmitting={false}
        currentStep={currentStep}
        handlePrevious={() => setCurrentStep(currentStep - 1)}
      />
    </form>
  );
};

export default CreatorStepSpecialties;
