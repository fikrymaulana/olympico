import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getAuthContext, getCurrentUser } from '@/lib/auth/session';
import { listExams } from '@/lib/exams/service';
import { startExamAction } from './actions';

export const metadata: Metadata = { title: 'Mock exams · Olympico' };
export const dynamic = 'force-dynamic';

const PAUSE: Record<string, string> = { not_allowed: 'No pausing', limited: 'Pausing allowed', unlimited: 'Pause any time' };
const REVIEW: Record<string, string> = {
  score_only: 'You see your score',
  answers: 'You see your score and the right answers',
  answers_and_explanations: 'You see the right answers with explanations',
};

export default async function ExamsPage({ searchParams }: { searchParams: { error?: string } }) {
  const user = await getCurrentUser();
  if (!user) redirect('/signin');
  if (user.role !== 'student') redirect('/account');
  const exams = (await listExams(getAuthContext(), user)) ?? [];

  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col px-4 sm:px-8">
      <header className="flex items-center justify-between py-6">
        <Link href="/student" className="inline-flex min-h-[44px] items-center font-display text-2xl font-semibold tracking-tight">Olympico</Link>
        <Link href="/student" className="inline-flex min-h-[44px] items-center text-base font-medium underline decoration-2 underline-offset-4">Back to my subjects</Link>
      </header>
      <main className="flex-1 pb-12">
        <h1 className="text-4xl font-semibold leading-tight">Mock exams</h1>
        <p className="mt-3 text-lg">A timed test like the real thing. The clock keeps going even if you close the page.</p>
        {searchParams.error && <p role="alert" className="mt-4 text-base text-wrong">That exam is not available. Please choose another one.</p>}
        {exams.length === 0 ? (
          <p className="mt-6 text-lg">There are no mock exams for your grade yet.</p>
        ) : (
          <ul className="mt-6 flex flex-col gap-4">
            {exams.map((exam) => {
              const inProgress = exam.latest?.status === 'in_progress';
              const finished = exam.latest && (exam.latest.status === 'completed' || exam.latest.status === 'expired');
              return (
                <li key={exam.paperId} className="piece p-5">
                  <h2 className="text-xl">{exam.title}</h2>
                  <p className="mt-1 text-base text-ink-soft">
                    {exam.questionCount} questions · {exam.durationMinutes ? `${exam.durationMinutes} minutes` : 'No time limit'} ·{' '}
                    {PAUSE[exam.pausePolicy]}{exam.pausePolicy === 'limited' && exam.maxPauses ? ` (up to ${exam.maxPauses})` : ''}
                  </p>
                  <p className="text-base text-ink-soft">{REVIEW[exam.reviewMode]}</p>
                  {finished && (
                    <p className="mt-2 text-base">
                      Last time: {exam.latest!.scorePercentage ?? 0}%.{' '}
                      <Link href={`/student/exams/${exam.latest!.sessionId}/review`} className="inline-flex min-h-[44px] items-center font-medium underline decoration-2 underline-offset-2">See that result</Link>
                    </p>
                  )}
                  <form action={startExamAction} className="mt-3">
                    <input type="hidden" name="paperId" value={exam.paperId} />
                    <button type="submit" className="piece-press min-h-[52px] px-5 text-lg font-medium">
                      {inProgress ? 'Continue this exam' : finished ? 'Try again' : 'Start this exam'}
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}
