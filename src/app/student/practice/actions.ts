'use server';

import { redirect } from 'next/navigation';
import type { FormState } from '@/components/auth/form-parts';
import { getAuthContext, getCurrentUser } from '@/lib/auth/session';
import { recordTutorialProgress, revealHint, startPractice, submitAnswer, type AnswerResult } from '@/lib/practice/service';

function logFailure(action: string, error: unknown) {
  const e = (error ?? {}) as { name?: string; code?: string; message?: string };
  console.error(`[practice] ${action} failed: ${[e.name, e.code, e.message].filter(Boolean).join(' ') || 'unknown error'}`);
}

async function requireStudent() {
  const user = await getCurrentUser();
  return user && user.role === 'student' ? user : null;
}

export async function startPracticeAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const input = Object.fromEntries(['mode', 'subjectCode', 'topicId', 'length', 'difficulty', 'feedback', 'hints']
    .map((key) => [key, formData.get(key) ? String(formData.get(key)) : undefined]));
  let sessionId: string | null = null;
  try {
    const user = await requireStudent();
    if (!user) return { status: 'error', message: 'Please sign in to practise.' };
    const result = await startPractice(getAuthContext(), user, input);
    if (result.ok) sessionId = result.sessionId;
    else if (result.code === 'VALIDATION_FAILED') return { status: 'error', message: 'Please choose an option for each highlighted question.', fields: result.fields, values: input as Record<string, string> };
    else if (result.code === 'NO_WEAK_QUESTIONS') return { status: 'error', message: 'Nothing to review yet. Practise first, and any questions you get wrong will show up here.', values: input as Record<string, string> };
    else if (result.code === 'NO_QUESTIONS') return { status: 'error', message: 'There are no questions for that choice yet. Try another subject or topic.', values: input as Record<string, string> };
    else return { status: 'error', message: 'That subject or topic is not available for your grade.', values: input as Record<string, string> };
  } catch (error) {
    logFailure('start', error);
    return { status: 'error', message: 'Something went wrong on our side. Please try again in a moment.' };
  }
  redirect(`/student/practice/${sessionId}`);
}

export async function hintAction(sessionId: string, itemId: string): Promise<{ hint: string } | { error: string }> {
  try {
    const user = await requireStudent();
    if (!user) return { error: 'Please sign in again.' };
    const result = await revealHint(getAuthContext(), user.id, sessionId, itemId);
    return result ?? { error: 'No hint is available for this question.' };
  } catch (error) {
    logFailure('hint', error);
    return { error: 'Something went wrong. Please try again.' };
  }
}

export async function answerAction(
  sessionId: string,
  itemId: string,
  response: { choiceLabels?: string[]; value?: string },
): Promise<AnswerResult | { ok: false; code: 'ERROR' }> {
  try {
    const user = await requireStudent();
    if (!user) return { ok: false, code: 'NOT_FOUND' };
    return await submitAnswer(getAuthContext(), user.id, sessionId, itemId, response);
  } catch (error) {
    logFailure('answer', error);
    return { ok: false, code: 'ERROR' };
  }
}

export async function tutorialStepAction(sessionId: string, itemId: string, step: number): Promise<void> {
  try {
    const user = await requireStudent();
    if (user) await recordTutorialProgress(getAuthContext(), user.id, sessionId, itemId, step);
  } catch (error) {
    logFailure('tutorial', error);
  }
}
