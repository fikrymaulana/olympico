import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SignOutButton } from '@/components/auth/sign-out-button';
import { getAuthContext, getCurrentUser } from '@/lib/auth/session';
import { getStudentHome } from '@/lib/family/service';
import { signOutAction } from '../(auth)/actions';

export const metadata: Metadata = { title: 'Your practice · JISMO' };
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
          JISMO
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
                  <p className="text-lg font-medium">Practice is being built</p>
                  <p className="mt-1 text-base text-ink-soft">
                    Soon you can practise {subject.name} here, with hints and step-by-step help.
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-lg">No subjects are available for your grade yet.</p>
        )}
      </main>
    </div>
  );
}
