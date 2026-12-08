import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { QuestionRunner } from '@/components/practice/question-runner';
import { getAuthContext, getCurrentUser } from '@/lib/auth/session';
import { getPracticeView } from '@/lib/practice/service';

export const metadata: Metadata = { title: 'Practice · Olympico' };
export const dynamic = 'force-dynamic';

export default async function PracticeSessionPage({ params }: { params: { sessionId: string } }) {
  const user = await getCurrentUser();
  if (!user) redirect('/signin');
  if (user.role !== 'student') redirect('/account');
  const view = await getPracticeView(getAuthContext(), user.id, params.sessionId);
  if (!view) notFound();
  if (view.status !== 'in_progress' || !view.current) redirect(`/student/practice/${view.sessionId}/summary`);

  const progress = Math.round((view.answered / view.total) * 100);
  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col px-4 sm:px-8">
      <header className="flex items-center justify-between py-6">
        <Link href="/student" className="inline-flex min-h-[44px] items-center font-display text-2xl font-semibold tracking-tight">Olympico</Link>
        <Link href="/student" className="inline-flex min-h-[44px] items-center text-base font-medium underline decoration-2 underline-offset-4">Stop for now</Link>
      </header>
      <main className="flex-1 pb-12">
        <h1 className="sr-only">Practice question {view.current.position} of {view.total}</h1>
        <div className="mb-6 flex items-center gap-3">
          <span className="text-base text-ink-soft tabular-nums">Question {view.current.position} of {view.total}</span>
          <div className="h-4 flex-1 overflow-hidden rounded-btn border-2 border-ink bg-white" role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={view.total} aria-valuenow={view.answered}>
            <div className="h-full bg-sun" style={{ width: `${progress}%` }} />
          </div>
          {view.correctSoFar !== null && <span className="text-base tabular-nums">{view.correctSoFar} right</span>}
        </div>
        {view.total < view.requested && view.current.position === 1 && (
          <p className="mb-4 text-base text-ink-soft">Only {view.total} question{view.total === 1 ? ' is' : 's are'} ready for this choice so far.</p>
        )}
        <QuestionRunner key={view.current.itemId} view={view} current={view.current} />
      </main>
    </div>
  );
}
