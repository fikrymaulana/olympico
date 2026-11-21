'use server';

import { revalidatePath } from 'next/cache';
import type { FormState } from '@/components/auth/form-parts';
import { getAuthContext, getCurrentUser, getRequestMeta } from '@/lib/auth/session';
import { transitionQuestion, updateQuestion, type TransitionAction } from '@/lib/admin/questions';

const GENERIC_ERROR = 'Something went wrong on our side. Nothing was saved. Please try again.';

function logFailure(action: string, error: unknown) {
  const e = (error ?? {}) as { name?: string; code?: string; message?: string };
  console.error(`[admin] ${action} failed: ${[e.name, e.code, e.message].filter(Boolean).join(' ') || 'unknown error'}`);
}

async function currentAdmin() {
  const user = await getCurrentUser();
  return user?.role === 'admin' ? user : null;
}

export async function saveQuestionAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const questionId = String(formData.get('questionId') ?? '');
  const choices: Record<string, string> = {};
  const imageAlt: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (key.startsWith('choice_')) choices[key.slice('choice_'.length)] = String(value);
    if (key.startsWith('alt_')) imageAlt[key.slice('alt_'.length)] = String(value);
  }
  const input = {
    stem: String(formData.get('stem') ?? ''),
    choices,
    correctLabel: formData.get('correctLabel') ? String(formData.get('correctLabel')) : undefined,
    acceptedAnswers: formData.has('acceptedAnswers') ? String(formData.get('acceptedAnswers')) : undefined,
    difficulty: String(formData.get('difficulty') ?? ''),
    topicId: String(formData.get('topicId') ?? ''),
    newTopic: String(formData.get('newTopic') ?? ''),
    imageAlt,
    hint: String(formData.get('hint') ?? ''),
    explanation: String(formData.get('explanation') ?? ''),
    steps: String(formData.get('steps') ?? '').split('\n').map((s) => s.trim()).filter(Boolean),
  };
  try {
    const admin = await currentAdmin();
    if (!admin) return { status: 'error', message: 'Please sign in as an admin first.' };
    const result = await updateQuestion(getAuthContext(), admin, questionId, input, getRequestMeta());
    if (result.ok) {
      revalidatePath(`/admin/questions/${questionId}`);
      revalidatePath('/admin/questions');
      return {
        status: 'success',
        message: result.sentBackToReview
          ? `Saved as version ${result.newVersion}. It went back to review, so children will not see it until it is approved and published again.`
          : `Saved as version ${result.newVersion}.`,
      };
    }
    if (result.code === 'NOT_FOUND') return { status: 'error', message: 'This question no longer exists.' };
    const fields = { ...result.fields };
    if (fields.steps) fields.steps = 'Use at most 10 steps of up to 500 characters each.';
    return { status: 'error', message: 'Please check the highlighted fields. Nothing was saved.', fields };
  } catch (error) {
    logFailure('save question', error);
    return { status: 'error', message: GENERIC_ERROR };
  }
}

export async function transitionAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const questionId = String(formData.get('questionId') ?? '');
  const action = String(formData.get('action') ?? '') as TransitionAction;
  const reason = formData.get('reason') ? String(formData.get('reason')) : undefined;
  try {
    const admin = await currentAdmin();
    if (!admin) return { status: 'error', message: 'Please sign in as an admin first.' };
    const result = await transitionQuestion(getAuthContext(), admin, questionId, action, reason, getRequestMeta());
    if (result.ok) {
      revalidatePath(`/admin/questions/${questionId}`);
      revalidatePath('/admin/questions');
      return { status: 'success' };
    }
    switch (result.code) {
      case 'NOT_READY':
        return { status: 'error', message: `This question is not ready: ${result.problems.join(' ')}` };
      case 'REASON_REQUIRED':
        return { status: 'error', message: 'Write a reason before withdrawing. It is kept with the question.', fields: { reason: 'Enter a reason.' } };
      case 'NOT_ALLOWED':
        return { status: 'error', message: 'That step is not possible from the current status. The page may be out of date; reload it.' };
      default:
        return { status: 'error', message: 'This question no longer exists.' };
    }
  } catch (error) {
    logFailure('change question status', error);
    return { status: 'error', message: GENERIC_ERROR };
  }
}
