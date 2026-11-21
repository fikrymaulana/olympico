'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { FormState } from '@/components/auth/form-parts';
import { getAuthContext, getCurrentUser, getRequestMeta } from '@/lib/auth/session';
import { createExam, duplicateExam, setExamQuestions, transitionExam, updateExamSettings, type ExamAction } from '@/lib/admin/exams';

const GENERIC_ERROR = 'Something went wrong on our side. Nothing was saved. Please try again.';
const NOT_EDITABLE = 'Only a draft exam can be changed. Move it back to draft, or make a copy.';

function logFailure(action: string, error: unknown) {
  const e = (error ?? {}) as { name?: string; code?: string; message?: string };
  console.error(`[admin] ${action} failed: ${[e.name, e.code, e.message].filter(Boolean).join(' ') || 'unknown error'}`);
}

async function currentAdmin() {
  const user = await getCurrentUser();
  return user?.role === 'admin' ? user : null;
}

const refresh = (paperId: string) => {
  revalidatePath(`/admin/exams/${paperId}`);
  revalidatePath('/admin/exams');
};

export async function createExamAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const input = { title: String(formData.get('title') ?? ''), subjectCode: String(formData.get('subjectCode') ?? ''), gradeCode: String(formData.get('gradeCode') ?? '') };
  let paperId: string | null = null;
  try {
    const admin = await currentAdmin();
    if (!admin) return { status: 'error', message: 'Please sign in as an admin first.' };
    const result = await createExam(getAuthContext(), admin, input, getRequestMeta());
    if (result.ok) paperId = result.paperId;
    else if (result.code === 'VALIDATION_FAILED') return { status: 'error', message: 'Please check the highlighted fields.', fields: result.fields, values: input };
    else return { status: 'error', message: GENERIC_ERROR, values: input };
  } catch (error) {
    logFailure('create exam', error);
    return { status: 'error', message: GENERIC_ERROR, values: input };
  }
  revalidatePath('/admin/exams');
  redirect(`/admin/exams/${paperId}`); // outside try: redirect works by throwing
}

export async function saveExamSettingsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const paperId = String(formData.get('paperId') ?? '');
  const input = Object.fromEntries(
    ['title', 'description', 'instructions', 'timerMode', 'durationMinutes', 'pausePolicy', 'maxPauses', 'pauseMinutesTotal', 'reviewMode']
      .map((key) => [key, String(formData.get(key) ?? '')]),
  );
  try {
    const admin = await currentAdmin();
    if (!admin) return { status: 'error', message: 'Please sign in as an admin first.' };
    const result = await updateExamSettings(getAuthContext(), admin, paperId, input, getRequestMeta());
    if (result.ok) {
      refresh(paperId);
      return { status: 'success', message: 'Rules saved.' };
    }
    if (result.code === 'VALIDATION_FAILED') return { status: 'error', message: 'Please check the highlighted fields. Nothing was saved.', fields: result.fields };
    if (result.code === 'NOT_EDITABLE') return { status: 'error', message: NOT_EDITABLE };
    return { status: 'error', message: 'This exam no longer exists.' };
  } catch (error) {
    logFailure('save exam settings', error);
    return { status: 'error', message: GENERIC_ERROR };
  }
}

export async function saveExamQuestionsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const paperId = String(formData.get('paperId') ?? '');
  const ids = formData.getAll('questionId').map(String);
  try {
    const admin = await currentAdmin();
    if (!admin) return { status: 'error', message: 'Please sign in as an admin first.' };
    const result = await setExamQuestions(getAuthContext(), admin, paperId, ids, getRequestMeta());
    if (result.ok) {
      refresh(paperId);
      return { status: 'success', message: ids.length === 1 ? 'Saved 1 question.' : `Saved ${ids.length} questions.` };
    }
    if (result.code === 'VALIDATION_FAILED') return { status: 'error', message: result.fields.questions ?? 'Please check the questions.' };
    if (result.code === 'NOT_EDITABLE') return { status: 'error', message: NOT_EDITABLE };
    return { status: 'error', message: 'This exam no longer exists.' };
  } catch (error) {
    logFailure('save exam questions', error);
    return { status: 'error', message: GENERIC_ERROR };
  }
}

export async function examStatusAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const paperId = String(formData.get('paperId') ?? '');
  const action = String(formData.get('action') ?? '');
  let copyId: string | null = null;
  try {
    const admin = await currentAdmin();
    if (!admin) return { status: 'error', message: 'Please sign in as an admin first.' };
    if (action === 'copy') {
      const copied = await duplicateExam(getAuthContext(), admin, paperId, getRequestMeta());
      if (!copied.ok) return { status: 'error', message: 'This exam no longer exists.' };
      copyId = copied.paperId;
    } else {
      const result = await transitionExam(getAuthContext(), admin, paperId, action as ExamAction, getRequestMeta());
      if (result.ok) {
        refresh(paperId);
        return { status: 'success' };
      }
      switch (result.code) {
        case 'NOT_READY': return { status: 'error', message: `Not ready to publish: ${result.problems.join(' ')}` };
        case 'HAS_SESSIONS': return { status: 'error', message: 'Children have already started this exam, so it cannot go back to draft. Make a copy to change it.' };
        case 'NOT_ALLOWED': return { status: 'error', message: 'That step is not possible from the current status. Reload the page.' };
        default: return { status: 'error', message: 'This exam no longer exists.' };
      }
    }
  } catch (error) {
    logFailure('change exam status', error);
    return { status: 'error', message: GENERIC_ERROR };
  }
  revalidatePath('/admin/exams');
  redirect(`/admin/exams/${copyId}`);
}
