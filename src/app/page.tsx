import Link from 'next/link';
import { SampleQuestion } from '@/components/sample-question';
import { signupNeedsInvite } from '@/lib/auth/config';

// Read SIGNUP_MODE when the page is requested, not when the app is built.
export const dynamic = 'force-dynamic';

export default function Home() {
  const inviteRequired = signupNeedsInvite();
  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 sm:px-8">
      <header className="flex items-baseline justify-between py-6">
        <p className="font-display text-2xl font-semibold tracking-tight">Olympico</p>
        <p className="text-sm text-ink-soft">Pilot</p>
      </header>

      <main className="flex-1 pb-12 pt-4 sm:pt-10">
        <div className="grid items-start gap-10 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
          <div>
            <h1 className="text-4xl font-semibold leading-tight sm:text-5xl">
              Maths and Science practice,{' '}
              <span className="highlight">one question at a time.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed">
              For pupils in Primary 1 to 6. A parent creates the family account and adds each child,
              and each child chooses their own password.
            </p>

            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-8" aria-label="Subjects">
              <li className="relative pt-8">
                <span className="subject-tab absolute left-3 top-0 bg-maths">Maths</span>
                <p className="piece px-4 py-3 text-base">Primary 1 to 6</p>
              </li>
              <li className="relative pt-8">
                <span className="subject-tab absolute left-3 top-0 bg-science">Science</span>
                <p className="piece px-4 py-3 text-base">Primary 2 to 6</p>
              </li>
            </ul>

            <div className="mt-10 flex max-w-xl flex-col gap-4 sm:flex-row sm:items-center">
              <Link
                href="/register"
                className="piece-press inline-flex min-h-[52px] items-center justify-center bg-tangerine px-5 text-lg font-medium text-ink"
              >
                Create a parent account
              </Link>
              <Link href="/signin" className="inline-flex min-h-[44px] items-center text-lg font-medium underline decoration-2 underline-offset-4">
                Sign in
              </Link>
            </div>
            <p className="mt-3 max-w-xl text-base text-ink-soft">
              {inviteRequired
                ? 'Parents sign up first, with the sign-up code from the person who invited them. Children cannot sign up on their own.'
                : 'Parents sign up first. Children cannot sign up on their own.'}
            </p>
          </div>

          <SampleQuestion />
        </div>
      </main>

      <footer className="border-t-2 border-ink py-5 text-sm text-ink-soft">
        <p>
          Pilot for invited families. The sample question was written for this page; no JISMO paper content
          is shown.
        </p>
      </footer>
    </div>
  );
}
