import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-screen max-w-xl flex-col px-4 sm:px-6">
      <header className="py-6">
        <Link href="/" className="inline-flex min-h-[44px] items-center font-display text-2xl font-semibold tracking-tight">Olympico</Link>
      </header>
      <main className="flex-1 pb-12 pt-2 sm:pt-8">
        <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">We can&apos;t find that page</h1>
        <p className="mt-3 text-lg leading-relaxed">
          The link may be wrong, or the page belongs to another account.
        </p>
        <Link href="/" className="piece-press mt-6 inline-flex min-h-[52px] items-center bg-tangerine px-5 text-lg font-medium text-ink">
          Go to the home page
        </Link>
      </main>
    </div>
  );
}
