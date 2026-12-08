import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SignOutButton } from '@/components/auth/sign-out-button';
import { getAuthContext, getCurrentUser } from '@/lib/auth/session';
import { getStudentHome } from '@/lib/family/service';
import { signOutAction } from '../(auth)/actions';

export const metadata: Metadata = { title: 'Your practice · Olympico' };
export const dynamic = 'force-dynamic';

export default async function StudentHomePage() {
  const user = await getCurrentUser();
  if (!user) redirect('/signin');
  if (user.role !== 'student') redirect('/account');
  const home = await getStudentHome(getAuthContext(), user.id);

  return (
    <div className="mx-auto flex min-h-screen max-w-4xl flex-col px-4 sm:px-8">
      <header className="flex items-center justify-between py-6">
        <Link href="/" className="inline-flex min-h-[44px] items-center font-display text-2xl font-semibold tracking-tight">
          Olympico
        </Link>
        <form action={signOutAction}>
          <SignOutButton />
        </form>
      </header>

      <main className="flex-1 pb-12 pt-4">
        <h1 className="text-4xl font-semibold leading-tight sm:text-5xl">
          Hi, <span className="highlight">{user.firstName}!</span>
        </h1>
        <p className="mt-3 text-lg">{home ? `Primary ${home.grade.slice(1)}` : 'Your grade is not set yet.'}</p>

        <h2 className="mt-10 text-2xl">Your subjects</h2>
        {home && home.subjects.length > 0 ? (
          <ul className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2">
            {home.subjects.map((subject) => (
              <li key={subject.code} className="relative pt-8">
                <span className={`subject-tab absolute left-4 top-0 ${subject.code === 'MA' ? 'bg-maths' : 'bg-science'}`}>{subject.name}</span>
                <div className="piece p-5">
                  <p className="text-base text-ink-soft">Practise {subject.name} with hints and step-by-step help.</p>
                  <Link
                    href={`/student/practice/new?subject=${subject.code}`}
                    className="piece-press mt-4 inline-flex min-h-[52px] items-center px-5 text-lg font-medium"
                  >
                    Practise {subject.name}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-lg">No subjects are available for your grade yet.</p>
        )}

        <section aria-labelledby="progress-heading" className="mt-12">
          <h2 id="progress-heading" className="text-2xl">Your progress</h2>
          <p className="mt-2 text-lg">See what you answered this week and how each topic is going.</p>
          <Link href="/student/progress" className="piece-press mt-4 inline-flex min-h-[52px] items-center px-5 text-lg font-medium">See my progress</Link>
        </section>

        <section aria-labelledby="exams-heading" className="mt-12">
          <h2 id="exams-heading" className="text-2xl">Mock exams</h2>
          <p className="mt-2 text-lg">Try a timed test like the real thing.</p>
          <Link href="/student/exams" className="piece-press mt-4 inline-flex min-h-[52px] items-center px-5 text-lg font-medium">See mock exams</Link>
        </section>
      </main>
    </div>
  );
}
