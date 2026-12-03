"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import { signIn } from "next-auth/react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

interface Props {
  ticket: string;
  email: string;
  name: string;
  picture: string | null;
}

// Same rule as the server: 01XXXXXXXXX, optionally prefixed with 88 or +88.
const BD_PHONE_REGEX = /^(?:\+?88)?01[3-9]\d{8}$/;

const inputClass =
  "w-full px-4 py-2 bg-white border-2 rounded-xl outline-none transition-all border-gray-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 hover:border-gray-300";

export default function GoogleCompleteForm({ ticket, email, name, picture }: Props) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(name);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [gender, setGender] = useState<"" | "MALE" | "FEMALE">("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");

    const phone = phoneNumber.replace(/[\s-]/g, "");
    if (displayName.trim().length < 3) return setError("Name must be at least 3 characters.");
    if (!BD_PHONE_REGEX.test(phone)) {
      return setError("Enter a valid Bangladeshi mobile number, e.g. 01XXXXXXXXX.");
    }
    if (!gender) return setError("Please select your gender.");

    setSubmitting(true);
    try {
      const result = await signIn("google-signup", {
        ticket,
        displayName: displayName.trim(),
        phoneNumber: phone,
        gender,
        redirect: false,
      });
      if (result?.error) {
        setError(result.error);
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className='space-y-5'
      noValidate
    >
      <div className='flex items-center gap-3'>
        {picture ? (
          <Image
            src={picture}
            alt=''
            width={48}
            height={48}
            unoptimized
            className='h-12 w-12 rounded-full object-cover'
          />
        ) : null}
        <div>
          <h1 className='text-xl font-bold text-navy'>Complete your sign-up</h1>
          <p className='text-sm text-gray-600'>{email}</p>
        </div>
      </div>
      <p className='text-sm text-gray-600'>
        We need a couple of details before creating your Aloskill account.
      </p>

      <div>
        <label
          htmlFor='displayName'
          className='mb-2 block text-sm font-semibold text-navy'
        >
          Full name
        </label>
        <input
          id='displayName'
          value={displayName}
          onChange={e => setDisplayName(e.target.value)}
          autoComplete='name'
          className={inputClass}
          required
        />
      </div>

      <div>
        <label
          htmlFor='phoneNumber'
          className='mb-2 block text-sm font-semibold text-navy'
        >
          Mobile number
        </label>
        <input
          id='phoneNumber'
          type='tel'
          inputMode='tel'
          value={phoneNumber}
          onChange={e => setPhoneNumber(e.target.value)}
          placeholder='01XXXXXXXXX'
          autoComplete='tel'
          className={inputClass}
          required
        />
      </div>

      <div>
        <label
          htmlFor='gender'
          className='mb-2 block text-sm font-semibold text-navy'
        >
          Gender
        </label>
        <select
          id='gender'
          value={gender}
          onChange={e => setGender(e.target.value as "" | "MALE" | "FEMALE")}
          className={inputClass}
          required
        >
          <option
            value=''
            disabled
          >
            Select gender
          </option>
          <option value='MALE'>Male</option>
          <option value='FEMALE'>Female</option>
        </select>
      </div>

      {error && (
        <p
          role='alert'
          className='flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800'
        >
          <AlertCircle className='mt-0.5 h-4 w-4 shrink-0' />
          {error}
        </p>
      )}

      <button
        type='submit'
        disabled={submitting}
        className='flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60'
      >
        {submitting && <Loader2 className='h-4 w-4 animate-spin' />}
        Create my account
      </button>
    </form>
  );
}
