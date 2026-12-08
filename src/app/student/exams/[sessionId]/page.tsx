import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ExamRunner } from '@/components/exams/exam-runner';
import { getAuthContext, getCurrentUser } from '@/lib/auth/session';
import { getExamState } from '@/lib/exams/service';

export const metadata: Metadata = { title: 'Mock exam · Olympico' };
export const dynamic = 'force-dynamic';

export default async function ExamPage({ params }: { params: { sessionId: string } }) {
  const user = await getCurrentUser();
  if (!user) redirect('/signin');
  if (user.role !== 'student') redirect('/account');
  const state = await getExamState(getAuthContext(), user.id, params.sessionId);
  if (!state) notFound();
  if (state.status !== 'in_progress') redirect(`/student/exams/${state.sessionId}/review`);

  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col px-4 sm:px-8">
      <header className="flex items-center justify-between py-4">
        <Link href="/student/exams" className="inline-flex min-h-[44px] items-center font-display text-2xl font-semibold tracking-tight">Olympico</Link>
        <Link href="/student/exams" className="inline-flex min-h-[44px] items-center text-base font-medium underline decoration-2 underline-offset-4">Leave (the clock keeps going)</Link>
      </header>
      <main className="flex-1 pb-12">
        <h1 className="mb-2 text-2xl font-semibold">{state.title}</h1>
        <ExamRunner state={state} />
      </main>
    </div>
  );
}
