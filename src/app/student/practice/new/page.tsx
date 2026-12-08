import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { PracticeSetupForm } from '@/components/practice/setup-form';
import { getAuthContext, getCurrentUser } from '@/lib/auth/session';
import { getPracticeOptions } from '@/lib/practice/service';

export const metadata: Metadata = { title: 'Start practice · Olympico' };
export const dynamic = 'force-dynamic';

export default async function NewPracticePage({ searchParams }: { searchParams: { subject?: string; mode?: string } }) {
  const user = await getCurrentUser();
  if (!user) redirect('/signin');
  if (user.role !== 'student') redirect('/account');
  const options = await getPracticeOptions(getAuthContext(), user.id);

  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col px-4 sm:px-8">
      <header className="flex items-center justify-between py-6">
        <Link href="/student" className="inline-flex min-h-[44px] items-center font-display text-2xl font-semibold tracking-tight">Olympico</Link>
        <Link href="/student" className="inline-flex min-h-[44px] items-center text-base font-medium underline decoration-2 underline-offset-4">Back to my subjects</Link>
      </header>
      <main className="flex-1 pb-12 pt-2">
        <h1 className="text-4xl font-semibold leading-tight">Start practice</h1>
        <div className="piece mt-6 p-5 sm:p-7">
          {options && options.subjects.some((s) => s.questionCount > 0) ? (
            <PracticeSetupForm options={options} initialSubject={searchParams.subject} initialMode={searchParams.mode} />
          ) : (
            <p className="text-lg">There are no practice questions for your grade yet. Please check back soon.</p>
          )}
        </div>
      </main>
    </div>
  );
}
