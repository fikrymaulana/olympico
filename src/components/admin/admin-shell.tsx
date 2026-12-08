import Link from 'next/link';
import type { ReactNode } from 'react';
import { SignOutButton } from '@/components/auth/sign-out-button';
import { signOutAction } from '@/app/(auth)/actions';

/** Page frame for admin screens: wider than the parent screens, because tables need room. */
const NAV = [
  { href: '/admin/questions', label: 'Question bank', key: 'questions' },
  { href: '/admin/exams', label: 'Mock exams', key: 'exams' },
  { href: '/admin/papers', label: 'Papers and rights', key: 'papers' },
  { href: '/admin/invitations', label: 'Sign-up codes', key: 'invitations' },
  { href: '/admin/accounts', label: 'Accounts', key: 'accounts' },
] as const;

export function AdminShell({ email, current, children }: { email: string; current: (typeof NAV)[number]['key']; children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 sm:px-8">
      <header className="flex flex-wrap items-center justify-between gap-3 py-5">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
          <Link href="/" className="inline-flex min-h-[44px] items-center font-display text-2xl font-semibold tracking-tight">
            Olympico
          </Link>
          <nav aria-label="Admin" className="flex flex-wrap gap-x-5">
            {NAV.map((item) => (
              <Link
                key={item.key}
                href={item.href}
                aria-current={current === item.key ? 'page' : undefined}
                className={`inline-flex min-h-[44px] items-center text-base font-medium underline-offset-4 ${current === item.key ? 'underline decoration-[3px]' : 'hover:underline hover:decoration-2'}`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-4">
          <p className="hidden text-sm text-ink-soft sm:block">Admin · {email}</p>
          <form action={signOutAction}>
            <SignOutButton />
          </form>
        </div>
      </header>
      <main className="flex-1 pb-12 pt-2">{children}</main>
      <footer className="border-t-2 border-ink py-5 text-sm text-ink-soft">
        <p>Internal admin area. Every change here is recorded with your account.</p>
      </footer>
    </div>
  );
}
