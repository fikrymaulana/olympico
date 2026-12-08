import type { Metadata } from 'next';
import Link from 'next/link';
import { QuestionImages } from '@/components/content/question-images';
import { redirect } from 'next/navigation';
import { getAuthContext, getCurrentUser } from '@/lib/auth/session';
import { getExamReview } from '@/lib/exams/service';

export const metadata: Metadata = { title: 'Exam results · Olympico' };
export const dynamic = 'force-dynamic';

export default async function ExamReviewPage({ params }: { params: { sessionId: string } }) {
  const user = await getCurrentUser();
  if (!user) redirect('/signin');
  if (user.role !== 'student') redirect('/account');
  const review = await getExamReview(getAuthContext(), user.id, params.sessionId);
  if (!review) redirect(`/student/exams/${params.sessionId}`); // still running, or not this student's

  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col px-4 sm:px-8">
      <header className="flex items-center justify-between py-6">
        <Link href="/student" className="inline-flex min-h-[44px] items-center font-display text-2xl font-semibold tracking-tight">Olympico</Link>
      </header>
      <main className="flex-1 pb-12">
        <h1 className="text-4xl font-semibold leading-tight">{review.status === 'expired' ? 'Time is up!' : 'Exam finished!'}</h1>
        <p className="mt-2 text-lg text-ink-soft">{review.title}</p>
        <p className="mt-4 text-2xl">
          You scored <span className="highlight font-display">{review.correct} out of {review.total}</span> ({review.scorePercentage}%).
        </p>
        <p className="mt-1 text-base text-ink-soft">{review.incorrect} not quite right, {review.skipped} not answered.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/student/exams" className="piece-press inline-flex min-h-[52px] items-center bg-tangerine px-5 text-lg font-medium text-ink">Back to mock exams</Link>
          <Link href="/student" className="piece-press inline-flex min-h-[52px] items-center px-5 text-lg font-medium">My subjects</Link>
        </div>

        {review.items === null ? (
          <p className="mt-8 rounded-field border-2 border-dashed border-ink px-4 py-3 text-base">This exam shows your score only, like many real exams.</p>
        ) : (
          <>
            <h2 className="mt-10 text-2xl">Your answers</h2>
            <ol className="mt-4 flex flex-col gap-4">
              {review.items.map((item) => (
                <li key={item.order} className={`rounded-card border-2 px-5 py-4 ${item.isCorrect ? 'border-correct' : 'border-ink'}`}>
                  <p className="text-sm text-ink-soft">Question {item.order}</p>
                  <p className="mt-1 text-lg">{item.stem}</p>
                  <QuestionImages images={item.images} className="mt-3" />
                  <p className={`mt-2 font-medium ${item.isCorrect ? 'text-correct' : 'text-wrong'}`}>
                    {item.isCorrect === null ? 'Not answered' : `${item.isCorrect ? 'Right' : 'Not quite'}: ${item.yourAnswer}`}
                  </p>
                  {!item.isCorrect && <p className="text-base">The answer is <span className="font-medium">{item.correctAnswer}</span>.</p>}
                  {item.explanation && <p className="mt-2 text-base leading-relaxed">{item.explanation}</p>}
                  {item.steps.length > 0 && (
                    <details className="mt-2">
                      <summary className="inline-flex min-h-[44px] items-center font-medium underline decoration-2 underline-offset-4">See it step by step</summary>
                      <ol className="mt-1 list-decimal space-y-1 pl-6 text-base">{item.steps.map((s) => <li key={s}>{s}</li>)}</ol>
                    </details>
                  )}
                </li>
              ))}
            </ol>
          </>
        )}
      </main>
    </div>
  );
}
