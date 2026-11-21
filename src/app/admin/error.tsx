'use client';

import Link from 'next/link';

export default function AdminError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 sm:px-8">
      <h1 className="text-3xl font-semibold">This page could not load</h1>
      <p className="mt-3 text-lg">Something went wrong on our side. Nothing you changed was lost if you had already saved it.</p>
      <div className="mt-6 flex flex-wrap gap-4">
        <button type="button" onClick={reset} className="piece-press min-h-[48px] bg-tangerine px-5 py-2 text-base font-medium">
          Try again
        </button>
        <Link href="/admin" className="inline-flex min-h-[48px] items-center text-base font-medium underline decoration-2 underline-offset-4">
          Back to the admin area
        </Link>
      </div>
    </div>
  );
}
