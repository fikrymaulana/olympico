import type { Metadata } from 'next';
import Link from 'next/link';
import { QuestionImages } from '@/components/content/question-images';
import { notFound, redirect } from 'next/navigation';
import { getAuthContext, getCurrentUser } from '@/lib/auth/session';
import { getPracticeSummary } from '@/lib/practice/service';

export const metadata: Metadata = { title: 'Practice results · Olympico' };
export const dynamic = 'force-dynamic';

export default async function PracticeSummaryPage({ params }: { params: { sessionId: string } }) {
  const user = await getCurrentUser();
  if (!user) redirect('/signin');
  if (user.role !== 'student') redirect('/account');
  const summary = await getPracticeSummary(getAuthContext(), user.id, params.sessionId);
  if (!summary) {
    // Still in progress (answers stay hidden), or not this student's session.
    redirect(`/student/practice/${params.sessionId}`);
  }
  if (summary.total === 0) notFound();

  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col px-4 sm:px-8">
      <header className="flex items-center justify-between py-6">
        <Link href="/student" className="inline-flex min-h-[44px] items-center font-display text-2xl font-semibold tracking-tight">Olympico</Link>
      </header>
      <main className="flex-1 pb-12">
        <h1 className="text-4xl font-semibold leading-tight">
          {summary.status === 'expired' ? 'This practice timed out' : 'Practice finished!'}
        </h1>
        <p className="mt-3 text-2xl">
          You got <span className="highlight font-display">{summary.correct} out of {summary.total}</span> right.
        </p>
        {summary.status === 'expired' && (
          <p className="mt-2 text-base text-ink-soft">It had no activity for 24 hours, so it closed. Answers you gave still count.</p>
        )}
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/student/practice/new" className="piece-press inline-flex min-h-[52px] items-center bg-tangerine px-5 text-lg font-medium text-ink">Practise again</Link>
          <Link href="/student" className="piece-press inline-flex min-h-[52px] items-center px-5 text-lg font-medium">Back to my subjects</Link>
        </div>

        <h2 className="mt-10 text-2xl">Your answers</h2>
        <ol className="mt-4 flex flex-col gap-4">
          {summary.items.map((item) => (
            <li key={item.itemId} className={`rounded-card border-2 px-5 py-4 ${item.isCorrect ? 'border-correct' : 'border-ink'}`}>
              <p className="text-sm text-ink-soft">Question {item.position}</p>
              <p className="mt-1 text-lg">{item.stem}</p>
              <QuestionImages images={item.images} className="mt-3" />
              <p className={`mt-2 font-medium ${item.isCorrect ? 'text-correct' : 'text-wrong'}`}>
                {item.isCorrect ? 'Right' : item.answered ? 'Not quite' : 'Not answered'}: {item.yourAnswer}
              </p>
              {!item.isCorrect && <p className="text-base">The answer is <span className="font-medium">{item.correctAnswer}</span>.</p>}
              {item.explanation && <p className="mt-2 text-base leading-relaxed">{item.explanation}</p>}
              {item.steps.length > 0 && (
                <details className="mt-2">
                  <summary className="inline-flex min-h-[44px] items-center font-medium underline decoration-2 underline-offset-4">See it step by step</summary>
                  <ol className="mt-1 list-decimal space-y-1 pl-6 text-base">
                    {item.steps.map((step) => <li key={step}>{step}</li>)}
                  </ol>
                </details>
              )}
            </li>
          ))}
        </ol>
      </main>
    </div>
  );
}
