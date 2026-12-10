"use client";

import { apiClient } from "@/lib/api/client.ts";
import { IMAGE_PRESETS, compressImage } from "@/lib/images/compressImage";
import { ImagePlus, Loader2, X } from "lucide-react";
import Image from "next/image";
import { useState, type ChangeEvent, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { ErrorMsg, FieldLabel, inputClass, StepHeader } from "./creatorFormUi.tsx";
import InstructorRegistrationFooterAction from "./InstructorRegistrationFooterAction.tsx";
import type { FormData } from "./InstructorRegistrationForm.tsx";

type MakerErrors = Partial<Record<"whatYouMake" | "category" | "samplePhotos" | "source", string>>;

const MAX_PHOTOS = 3;
// Matches the server limit on /course/signup-file-upload.
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const CreatorStepMaker = ({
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
  const maker = instructorData.maker;
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState<MakerErrors>({});

  const update = (patch: Partial<FormData["maker"]>) =>
    setInstructorData(prev => ({ ...prev, maker: { ...prev.maker, ...patch } }));

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrors(prev => ({ ...prev, samplePhotos: "Choose an image file." }));
      return;
    }
    setUploading(true);
    setErrors(prev => ({ ...prev, samplePhotos: "" }));
    try {
      // Shrink before upload; the 5 MB server limit applies to the result.
      const compressed = await compressImage(file, IMAGE_PRESETS.photo);
      if (compressed.size > MAX_IMAGE_BYTES) {
        setErrors(prev => ({ ...prev, samplePhotos: "Each photo must be 5 MB or smaller." }));
        return;
      }
      const body = new FormData();
      body.append("file", compressed);
      // Public, image-only route; the server chooses the storage folder.
      const response = await apiClient.postFormData<string>("/course/signup-file-upload", body);
      if (!response.success || !response.data) {
        setErrors(prev => ({ ...prev, samplePhotos: response.message || "Upload failed. Please try again." }));
        return;
      }
      const url = response.data;
      setInstructorData(prev => ({
        ...prev,
        maker: { ...prev.maker, samplePhotos: [...prev.maker.samplePhotos, url].slice(0, MAX_PHOTOS) },
      }));
    } catch (error) {
      setErrors(prev => ({ ...prev, samplePhotos: error instanceof Error ? error.message : "Upload failed." }));
    } finally {
      setUploading(false);
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const next: MakerErrors = {};
    if (maker.whatYouMake.trim().length < 10) next.whatYouMake = "Tell us a little more (10+ characters).";
    if (maker.category.trim().length < 2) next.category = "Enter a category, e.g. Stationery or Electronics kits.";
    if (maker.samplePhotos.length === 0) next.samplePhotos = "Add at least one sample photo.";
    if (!maker.source) next.source = "Choose one.";
    setErrors(next);
    if (Object.keys(next).length === 0) setCurrentStep(currentStep + 1);
  };

  return (
    <form onSubmit={onSubmit} className='space-y-5'>
      <StepHeader
        title='Your tools and products'
        subtitle='Tell us what you would sell. Aloskill stores and ships approved products for you.'
      />

      <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
        <div className='min-w-0 sm:col-span-2'>
          <FieldLabel htmlFor='whatYouMake' required>What do you make or sell?</FieldLabel>
          <textarea
            id='whatYouMake'
            rows={3}
            maxLength={500}
            value={maker.whatYouMake}
            onChange={event => update({ whatYouMake: event.target.value })}
            placeholder='e.g. Arduino learning kits for school students, assembled and tested by us'
            className={inputClass(Boolean(errors.whatYouMake))}
          />
          <ErrorMsg msg={errors.whatYouMake} />
        </div>
        <div className='min-w-0'>
          <FieldLabel htmlFor='makerCategory' required>Category</FieldLabel>
          <input
            id='makerCategory'
            value={maker.category}
            maxLength={60}
            onChange={event => update({ category: event.target.value })}
            placeholder='e.g. Stationery'
            className={inputClass(Boolean(errors.category))}
          />
          <ErrorMsg msg={errors.category} />
        </div>
        <fieldset className='min-w-0'>
          <legend className='mb-1.5 block text-sm font-semibold uppercase tracking-wide text-muted'>
            Who makes them? <span className='text-orange-dark'>*</span>
          </legend>
          <div className='flex gap-2'>
            {[
              { value: "OWN", label: "I make them" },
              { value: "RESELL", label: "I resell them" },
            ].map(option => (
              <label
                key={option.value}
                className={`flex flex-1 cursor-pointer items-center justify-center rounded border px-3 py-2.5 text-sm ${
                  maker.source === option.value
                    ? "border-orange-500 bg-orange-50 font-semibold text-orange-700"
                    : "border-gray-200 bg-gray-50 text-gray-600"
                }`}
              >
                <input
                  type='radio'
                  name='makerSource'
                  className='sr-only'
                  checked={maker.source === option.value}
                  onChange={() => update({ source: option.value as "OWN" | "RESELL" })}
                />
                {option.label}
              </label>
            ))}
          </div>
          <ErrorMsg msg={errors.source} />
        </fieldset>
      </div>

      <div>
        <FieldLabel required>Sample photos ({maker.samplePhotos.length}/{MAX_PHOTOS})</FieldLabel>
        <div className='flex flex-wrap gap-3'>
          {maker.samplePhotos.map(url => (
            <div key={url} className='relative h-24 w-24 overflow-hidden rounded-lg border border-gray-200'>
              <Image src={url} alt='Sample product' fill sizes='96px' className='object-cover' unoptimized />
              <button
                type='button'
                onClick={() => update({ samplePhotos: maker.samplePhotos.filter(item => item !== url) })}
                className='absolute right-1 top-1 rounded-full bg-white/90 p-0.5 text-gray-600 shadow hover:text-red-500'
                aria-label='Remove photo'
              >
                <X className='h-3.5 w-3.5' />
              </button>
            </div>
          ))}
          {maker.samplePhotos.length < MAX_PHOTOS && (
            <label className='flex h-24 w-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-gray-300 text-xs text-gray-500 hover:border-orange-300 hover:text-orange-600'>
              {uploading ? <Loader2 className='h-5 w-5 animate-spin' /> : <ImagePlus className='h-5 w-5' />}
              {uploading ? "Uploading" : "Add photo"}
              <input type='file' accept='image/*' className='sr-only' onChange={upload} disabled={uploading} />
            </label>
          )}
        </div>
        <ErrorMsg msg={errors.samplePhotos} />
      </div>

      <InstructorRegistrationFooterAction
        isSubmitting={uploading}
        currentStep={currentStep}
        handlePrevious={() => setCurrentStep(currentStep - 1)}
      />
    </form>
  );
};

export default CreatorStepMaker;
