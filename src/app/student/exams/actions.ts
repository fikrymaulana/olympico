'use server';

import { redirect } from 'next/navigation';
import { getAuthContext, getCurrentUser } from '@/lib/auth/session';
import { pauseExam, resumeExam, saveExamAnswer, setExamFlag, startExam, submitExam } from '@/lib/exams/service';

function logFailure(action: string, error: unknown) {
  const e = (error ?? {}) as { name?: string; code?: string; message?: string };
  console.error(`[exams] ${action} failed: ${[e.name, e.code, e.message].filter(Boolean).join(' ') || 'unknown error'}`);
}

async function student() {
  const user = await getCurrentUser();
  return user && user.role === 'student' ? user : null;
}

export async function startExamAction(formData: FormData): Promise<void> {
  let target = '/student/exams?error=unavailable';
  try {
    const user = await student();
    if (!user) redirect('/signin');
    const result = await startExam(getAuthContext(), user, String(formData.get('paperId') ?? ''));
    if (result.ok) target = `/student/exams/${result.sessionId}`;
  } catch (error) {
    if ((error as { digest?: string })?.digest?.startsWith('NEXT_REDIRECT')) throw error;
    logFailure('start', error);
  }
  redirect(target);
}

type Result = { ok: boolean; code?: string };

export async function saveExamAnswerAction(sessionId: string, attemptId: string, answer: { choiceLabel?: string; value?: string }): Promise<Result> {
  try {
    const user = await student();
    if (!user) return { ok: false, code: 'NOT_FOUND' };
    return await saveExamAnswer(getAuthContext(), user.id, sessionId, attemptId, answer);
  } catch (error) {
    logFailure('answer', error);
    return { ok: false, code: 'ERROR' };
  }
}

export async function flagExamAction(sessionId: string, attemptId: string, flagged: boolean): Promise<Result> {
  try {
    const user = await student();
    if (!user) return { ok: false };
    return await setExamFlag(getAuthContext(), user.id, sessionId, attemptId, flagged);
  } catch (error) {
    logFailure('flag', error);
    return { ok: false };
  }
}

export async function pauseExamAction(sessionId: string): Promise<Result> {
  try {
    const user = await student();
    if (!user) return { ok: false };
    return await pauseExam(getAuthContext(), user.id, sessionId);
  } catch (error) {
    logFailure('pause', error);
    return { ok: false, code: 'ERROR' };
  }
}

export async function resumeExamAction(sessionId: string): Promise<Result> {
  try {
    const user = await student();
    if (!user) return { ok: false };
    return await resumeExam(getAuthContext(), user.id, sessionId);
  } catch (error) {
    logFailure('resume', error);
    return { ok: false };
  }
}

export async function submitExamAction(sessionId: string): Promise<void> {
  try {
    const user = await student();
    if (user) await submitExam(getAuthContext(), user.id, sessionId);
  } catch (error) {
    logFailure('submit', error);
  }
  redirect(`/student/exams/${sessionId}/review`);
}
