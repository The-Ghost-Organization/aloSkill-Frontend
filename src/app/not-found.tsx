import PublicShell from "@/components/shared/layout/PublicShell";
import Link from "next/link";

/** Unknown URLs keep the shared header and left menu so visitors can find their way back. */
export default function NotFound() {
  return (
    <PublicShell>
      <div className='mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center'>
        <p className='text-sm font-semibold text-orange-600'>404</p>
        <h1 className='mt-2 text-3xl font-extrabold text-navy'>Page not found</h1>
        <p className='mt-3 text-slate-600'>
          The page you are looking for does not exist or has moved.
        </p>
        <Link
          href='/'
          className='mt-8 rounded-full bg-orange-500 px-6 py-2.5 text-sm font-semibold text-white hover:bg-orange-600'
        >
          Back to home
        </Link>
      </div>
    </PublicShell>
  );
}
