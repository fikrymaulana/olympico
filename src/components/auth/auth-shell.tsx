import Link from 'next/link';
import type { ReactNode } from 'react';

/** Page frame for the parent account screens: calm, one card, one action. */
export function AuthShell({
  title,
  intro,
  children,
  footer,
  label = 'Parent account',
}: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  label?: string;
}) {
  return (
    <div className="mx-auto flex min-h-screen max-w-xl flex-col px-4 sm:px-6">
      <header className="flex items-baseline justify-between py-6">
        <Link href="/" className="inline-flex min-h-[44px] items-center font-display text-2xl font-semibold tracking-tight">
          Olympico
        </Link>
        <p className="text-sm text-ink-soft">{label}</p>
      </header>
      <main className="flex-1 pb-12 pt-2 sm:pt-8">
        <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">{title}</h1>
        {intro && <div className="mt-3 text-lg leading-relaxed">{intro}</div>}
        <div className="piece mt-6 p-5 sm:p-7">{children}</div>
        {footer && <div className="mt-6 text-base">{footer}</div>}
      </main>
      <footer className="border-t-2 border-ink py-5 text-sm text-ink-soft">
        <p>
          Pilot for invited families.{' '}
          <Link href="/privacy" className="underline decoration-2 underline-offset-2">
            How we handle your data
          </Link>
        </p>
      </footer>
    </div>
  );
}
