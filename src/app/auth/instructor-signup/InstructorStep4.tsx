import Toast from "@/components/toast/successToast.tsx";
import type { InstructorResponse } from "@/lib/api/auth.service.ts";
import { apiClient } from "@/lib/api/client.ts";
import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { useForm, type SubmitHandler } from "react-hook-form";
import { buildCreatorPayload, clearCreatorDraft } from "./creatorDraft.ts";
import InstructorRegistrationFooterAction from "./InstructorRegistrationFooterAction.tsx";
import type { FormData } from "./page.tsx";

type SlugStatus = { state: "idle" | "checking" | "ok" | "bad"; message: string };
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const toSlug = (value: string) =>
  value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

type Inputs = {
  bio: string;
  headline: string;
  website: string;
  terms: boolean;
  demoVideo: string;
};

const InstructorStep4 = ({
  currentStep,
  setCurrentStep,
  instructorData,
  setInstructorData,
  setApiResponse,
}: {
  currentStep: number;
  setCurrentStep: Dispatch<SetStateAction<number>>;
  instructorData: FormData;
  setInstructorData: Dispatch<SetStateAction<FormData>>;
  setApiResponse: Dispatch<SetStateAction<{ status: "" | "Success" | "Error"; message: string }>>;
}) => {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Inputs>();
  const [currentSkill, setCurrentSkill] = useState<string>("");
  const [error, setError] = useState<{ skillError: string; socialError: string }>({
    skillError: "",
    socialError: "",
  });
  const [currentSocial, setCurrentSocial] = useState<{ platform: string; url: string }>({
    platform: "",
    url: "",
  });
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const teaches = instructorData.specialties.includes("INSTRUCTOR");
  const [slug, setSlug] = useState(instructorData.slug || toSlug(instructorData.displayName));
  const [slugStatus, setSlugStatus] = useState<SlugStatus>({ state: "idle", message: "" });

  // Live availability check, debounced so typing does not flood the server.
  useEffect(() => {
    if (!slug) {
      setSlugStatus({ state: "idle", message: "" });
      return;
    }
    if (slug.length < 3 || !SLUG_PATTERN.test(slug)) {
      setSlugStatus({ state: "bad", message: "Use 3 to 40 lowercase English letters, numbers and single hyphens." });
      return;
    }
    setSlugStatus({ state: "checking", message: "Checking…" });
    const timer = setTimeout(async () => {
      const response = await apiClient.get<{ available: boolean; reason: string | null }>(
        `/creator/slug-available?slug=${encodeURIComponent(slug)}`
      );
      if (!response.success || !response.data) {
        setSlugStatus({ state: "idle", message: "" });
        return;
      }
      setSlugStatus(
        response.data.available
          ? { state: "ok", message: "Available" }
          : { state: "bad", message: response.data.reason ?? "That profile URL is taken." }
      );
    }, 400);
    return () => clearTimeout(timer);
  }, [slug]);

  // Router for redirecting after successful submission
  const router = useRouter();

  const onSubmit: SubmitHandler<Inputs> = async data => {
    if (instructorData.skills.length === 0) {
      setError({ ...error, skillError: "At least one skill is required." });
      return;
    }
    if (slugStatus.state === "bad" || slugStatus.state === "checking") {
      setApiResponse({ status: "Error", message: "Please choose an available profile URL." });
      return;
    }
    const finalData: FormData = {
      ...instructorData,
      bio: data.bio,
      headline: data.headline,
      website: data.website,
      demoVideo: data.demoVideo || undefined,
      slug,
    };
    setInstructorData(finalData);

    const response = await apiClient.post<InstructorResponse>(
      "/auth/register-creator",
      buildCreatorPayload(finalData)
    );

    if (!response.success) {
      setApiResponse({ status: "Error", message: response.message ?? "Something went wrong" });
      setToast({ message: "Error During Submission", type: "error" });
    } else {
      setApiResponse({
        status: "Success",
        message: response.message ?? "Application Submitted Successfully",
      });
      setToast({ message: "Application sent!", type: "success" });
      clearCreatorDraft();

      if (response?.data?.redirectToVerificationPage) {
        router.push("/auth/verification-sent");
      } else {
        setTimeout(() => {
          window.location.href = "/";
        }, 2000);
      }
    }
  };

  const handlePrevious = () => {
    setCurrentStep(currentStep - 1);
  };

  const handleAddSkill = () => {
    if (currentSkill.trim().length <= 3) {
      setError({ ...error, skillError: "Skill must be at least 4 characters long." });
      return;
    }
    if (!instructorData.skills.includes(currentSkill.trim().toUpperCase())) {
      setInstructorData(prevData => ({
        ...prevData,
        skills: [...prevData.skills, currentSkill.trim().toUpperCase()],
      }));
      setCurrentSkill("");
      setError({ skillError: "", socialError: "" });
    } else {
      setError({ ...error, skillError: "This skill already exists." });
    }
  };

  const removeSkill = (index: number) => {
    setInstructorData(prevData => ({
      ...prevData,
      skills: prevData.skills.filter((_, i) => i !== index),
    }));
  };

  const handleAddSocial = () => {
    if (currentSocial.platform === "" || currentSocial.url === "") {
      setError({ ...error, socialError: "Please fill both fields" });
      return;
    }

    if (!currentSocial.url) {
      setError({ ...error, socialError: "Please fill URL fields properly" });
      return;
    }

    const parsedUrl = new URL(currentSocial.url);

    if (!/^https?:$/.test(parsedUrl.protocol)) {
      setError({ ...error, socialError: "URL must use http or https protocol." });
      return;
    }
    const domainRegex = /^([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;
    if (!domainRegex.test(parsedUrl.hostname)) {
      setError({ ...error, socialError: "Hostname is invalid." });
      return;
    }

    if (
      !instructorData.socialAccount.some(account => account.platform === currentSocial.platform)
    ) {
      setInstructorData(prevData => ({
        ...prevData,
        socialAccount: [...prevData.socialAccount, currentSocial],
      }));
      setCurrentSocial({ platform: "", url: "" });
      setError({ skillError: "", socialError: "" });
    } else {
      setError({ ...error, socialError: "This social media account already exists." });
    }
  };

  const removeSocialAccount = (index: number) => {
    setInstructorData(prevData => ({
      ...prevData,
      socialAccount: prevData.socialAccount.filter((_, i) => i !== index),
    }));
  };

  const validateUrlFormat = (url: string | undefined): true | string => {
    if (!url) return true;
    if (url === "") return true;

    try {
      const parsedUrl = new URL(url);

      if (!/^https?:$/.test(parsedUrl.protocol)) {
        return "URL must use http or https protocol.";
      }
      const domainRegex = /^([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;
      if (!domainRegex.test(parsedUrl.hostname)) {
        return "Hostname is invalid.";
      }

      return true;
    } catch (_e) {
      return "Demo video must be a valid URL.";
    }
  };

  return (
    <div className='space-y-4'>
      <form
        onSubmit={handleSubmit(onSubmit)}
        className='space-y-4'
      >
        <div className='mb-4'>
          <h2 className='text-lg font-extrabold text-navy sm:text-xl'>Your public profile</h2>
          <p className='mt-0.5 text-xs text-muted'>
            This is what learners and readers see on your creator page.
          </p>
        </div>
        <div className='grid grid-cols-1 md:grid-cols-2 gap-3'>
          {/* Tell us about yourself */}
          <div className='md:col-span-2'>
            <label className='block text-sm font-medium text-navy mb-1'>
              <span className=''>Tell us about yourself *</span>
            </label>
            <textarea
              {...register("bio", {
                required: "Tell us about yourself",
                pattern: {
                  value: /^[^<>]{10,4000}$/,
                  message: "Angle brackets (< >) are not allowed.",
                },
                minLength: 10,
                maxLength: 4000,
              })}
              rows={3}
              defaultValue={instructorData.bio}
              placeholder='Tell us about yourself, what you teach, write or make, and what makes you unique...'
              className={`w-full text-sm px-3 py-2 rounded border focus:ring-1 focus:ring-orange focus:border-transparent focus:outline-none transition placeholder:text-sm resize-none ${errors.bio ? "border-red-200 bg-red-50" : "border-gray-200"}`}
            />
            {errors.bio && <span className='text-xs text-red-500 mt-1'>{errors.bio.message}</span>}
          </div>

          {/* Headline */}
          <div className='md:col-span-2'>
            <label htmlFor='headline' className='block text-sm font-medium text-navy mb-1'>
              Headline
            </label>
            <input
              id='headline'
              {...register("headline", {
                maxLength: { value: 120, message: "Keep the headline under 120 characters." },
                pattern: { value: /^[^<>]*$/, message: "Angle brackets (< >) are not allowed." },
              })}
              defaultValue={instructorData.headline}
              placeholder='e.g. Data science teacher and author of two novels'
              className={`w-full text-sm px-3 py-2 rounded border focus:ring-1 focus:ring-orange focus:border-transparent focus:outline-none transition placeholder:text-sm ${errors.headline ? "border-red-200 bg-red-50" : "border-gray-200"}`}
            />
            {errors.headline && <span className='text-xs text-red-500 mt-1'>{errors.headline.message}</span>}
          </div>

          {/* Profile URL */}
          <div className='md:col-span-2'>
            <label htmlFor='slug' className='block text-sm font-medium text-navy mb-1'>
              Profile URL
            </label>
            <div
              className={`flex items-center overflow-hidden rounded border text-sm ${slugStatus.state === "bad" ? "border-red-200 bg-red-50" : "border-gray-200"}`}
            >
              <span className='shrink-0 bg-gray-100 px-3 py-2 text-gray-500'>aloskill.com/creators/</span>
              <input
                id='slug'
                value={slug}
                onChange={e => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40))}
                placeholder='your-name'
                className='min-w-0 flex-1 bg-transparent px-2 py-2 focus:outline-none'
                aria-describedby='slug-status'
              />
            </div>
            <span
              id='slug-status'
              aria-live='polite'
              className={`mt-1 block text-xs ${slugStatus.state === "ok" ? "text-green-600" : slugStatus.state === "bad" ? "text-red-500" : "text-gray-400"}`}
            >
              {slugStatus.message || "Leave empty and we will make one from your name."}
            </span>
          </div>

          {/* Course Demo Video */}
          {teaches && (
          <div className='md:col-span-2'>
            <label className='block text-sm font-medium text-navy mb-1'>
              <span className=''>Course Demo Video Link </span>
            </label>
            <input
              {...register("demoVideo", {
                validate: validateUrlFormat,
              })}
              type='url'
              defaultValue={instructorData.demoVideo}
              placeholder='Course demo video link'
              className={`w-full text-sm px-3 py-2 rounded border focus:ring-1 focus:ring-orange focus:border-transparent focus:outline-none transition placeholder:text-sm resize-none ${errors.demoVideo ? "border-red-200 bg-red-50" : "border-gray-200"}`}
            />
            {errors.demoVideo && (
              <span className='text-xs text-red-500 mt-1'>{errors.demoVideo.message}</span>
            )}
          </div>
          )}

          {/* Skills */}
          <div className='md:col-span-2'>
            <label className='block text-sm font-medium text-navy mb-1'>
              <span className=''>Skills *</span>
            </label>
            <div className='flex gap-2 mb-2'>
              <input
                type='text'
                value={currentSkill}
                onChange={e => setCurrentSkill(e.target.value)}
                className={`w-full text-sm px-3 py-2 rounded border focus:ring-1 focus:ring-orange focus:border-transparent focus:outline-none transition placeholder:text-sm resize-none ${error.skillError ? "border-red-200 bg-red-50" : "border-gray-200"}`}
                placeholder='e.g., Python, TensorFlow'
              />
              <button
                type='button'
                onClick={handleAddSkill}
                className='px-3 py-1.5 bg-orange text-white rounded hover:bg-orange-light transition flex items-center gap-2 cursor-pointer text-sm'
              >
                <Plus className='w-4 h-4' />
                Add
              </button>
            </div>
            <div className='flex flex-wrap gap-2'>
              {instructorData.skills.map((skill, index) => (
                <span
                  key={index}
                  className='p-2 bg-orange text-white rounded text-xs flex items-center gap-2'
                >
                  {skill}
                  <button
                    type='button'
                    onClick={() => removeSkill(index)}
                    className='hover:text-muted transition duration-200 cursor-pointer'
                  >
                    <Trash2 className='w-3 h-3' />
                  </button>
                </span>
              ))}
            </div>
            {error.skillError && <span className='text-xs text-red-500'>{error.skillError}</span>}
          </div>

          {/* Social Accounts */}
          <div className='md:col-span-2'>
            <label className='block text-sm font-medium text-navy mb-1'>
              <span className=''>Social Accounts</span>
            </label>
            <div className='flex gap-2 mb-2'>
              <select
                value={currentSocial.platform}
                onChange={e => setCurrentSocial(prev => ({ ...prev, platform: e.target.value }))}
                className='flex-1 px-3 py-2 text-sm rounded border border-gray-200 focus:ring-1 focus:ring-orange focus:border-transparent focus:outline-none transition'
              >
                <option value=''>Select Platform</option>
                <option value='FACEBOOK'>Facebook</option>
                <option value='TWITTER'>Twitter</option>
                <option value='LINKEDIN'>LinkedIn</option>
                <option value='INSTAGRAM'>Instagram</option>
                <option value='YOUTUBE'>YouTube</option>
              </select>
              <input
                type='url'
                value={currentSocial.url}
                onChange={e => setCurrentSocial(prev => ({ ...prev, url: e.target.value }))}
                className='flex-1 px-3 py-2 text-sm rounded border border-gray-200 focus:ring-1 focus:ring-orange focus:border-transparent focus:outline-none transition'
                placeholder='Profile URL'
              />
              <button
                type='button'
                onClick={handleAddSocial}
                className='px-3 py-1.5 bg-orange text-white rounded hover:bg-orange-light transition flex items-center gap-2 cursor-pointer text-sm'
              >
                <Plus className='w-4 h-4' />
                Add
              </button>
            </div>
            <div className='space-y-1'>
              {instructorData.socialAccount.map((account, index) => (
                <div
                  key={index}
                  className='flex items-center justify-between px-2 py-1.5 bg-orange text-white rounded text-sm'
                >
                  <div>
                    <span className='font-semibold'>{account.platform} : </span>
                    <span className='ml-2'>{account.url}</span>
                  </div>
                  <button
                    type='button'
                    onClick={() => removeSocialAccount(index)}
                    className='hover:text-muted transition duration-200 cursor-pointer'
                  >
                    <Trash2 className='w-4 h-4' />
                  </button>
                </div>
              ))}
            </div>
            {error.socialError && <span className='text-xs text-red-500'>{error.socialError}</span>}
          </div>

          {/* Website */}
          <div className='md:col-span-2'>
            <label className='block text-sm font-medium text-navy mb-1'>
              <span className=''>Website</span>
            </label>
            <input
              {...register("website", {
                validate: validateUrlFormat,
              })}
              type='url'
              defaultValue={instructorData.website}
              placeholder='https://yourwebsite.com'
              className={`w-full text-sm px-3 py-2 rounded border focus:ring-1 focus:ring-orange focus:border-transparent focus:outline-none transition placeholder:text-sm resize-none ${errors.website ? "border-red-200 bg-red-50" : "border-gray-200"}`}
            />
            {errors.website && (
              <span className='text-xs text-red-500 mt-1'>{errors.website.message}</span>
            )}
          </div>

          {/* Terms and Condition */}
          <div>
            <label className='block text-sm font-medium text-navy mb-1'>
              <span className=''>Terms and Conditions</span>
            </label>
            <div className='flex items-center justify-start gap-2 text-sm mt-2'>
              <input
                {...register("terms", { required: "You must agree to our terms and conditions." })}
                type='checkbox'
                className='w-4 h-4 accent-orange'
              />
              <span>
                I agree to the{" "}
                <a href='/terms' target='_blank' className='text-orange-600 underline'>
                  Terms and Conditions
                </a>
              </span>
            </div>
            {errors.terms && (
              <span className='text-xs text-red-500 mt-1'>{errors.terms.message}</span>
            )}
          </div>
        </div>
        {/* Footer Actions */}
        <InstructorRegistrationFooterAction
          handlePrevious={handlePrevious}
          isSubmitting={isSubmitting}
          currentStep={currentStep}
          isLast
        />

        {toast && (
          <Toast
            message={toast.message}
            type={toast.type}
            onClose={() => setToast(null)}
          />
        )}
      </form>
    </div>
  );
};

export default InstructorStep4;
