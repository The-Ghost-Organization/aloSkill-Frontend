import type { ReactNode } from "react";

export const inputClass = (hasError: boolean) =>
  "w-full min-w-0 text-sm px-3 py-2.5 rounded border focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400 focus:outline-none transition-all placeholder:text-gray-400 placeholder:text-sm bg-gray-50 focus:bg-white " +
  (hasError ? "border-red-300 bg-red-50 focus:ring-red-200 focus:border-red-400" : "border-gray-200");

export const FieldLabel = ({ children, required, htmlFor }: { children: ReactNode; required?: boolean; htmlFor?: string }) => (
  <label htmlFor={htmlFor} className='mb-1.5 block text-sm font-semibold uppercase tracking-wide text-muted'>
    {children}
    {required && <span className='ml-0.5 text-orange-dark'>*</span>}
  </label>
);

export const ErrorMsg = ({ msg }: { msg?: string }) =>
  msg ? (
    <p className='mt-1.5 flex items-start gap-1 text-xs text-red-500' role='alert'>
      <span className='mt-0.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-red-400' />
      {msg}
    </p>
  ) : null;

export const StepHeader = ({ title, subtitle }: { title: string; subtitle: string }) => (
  <div>
    <h2 className='text-lg font-extrabold text-navy sm:text-xl'>{title}</h2>
    <p className='mt-0.5 text-xs text-muted'>{subtitle}</p>
  </div>
);

export const isHttpUrl = (value: string) => {
  try {
    const url = new URL(value);
    return /^https?:$/.test(url.protocol) && /\.[a-z]{2,}$/i.test(url.hostname);
  } catch {
    return false;
  }
};
