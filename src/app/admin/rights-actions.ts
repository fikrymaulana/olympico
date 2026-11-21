'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { FormState } from '@/components/auth/form-parts';
import { getAuthContext, getCurrentUser, getRequestMeta } from '@/lib/auth/session';
import { createPaper, recordGrant, revokeGrant } from '@/lib/admin/rights';

const GENERIC_ERROR = 'Something went wrong on our side. Nothing was saved. Please try again.';

function logFailure(action: string, error: unknown) {
  const e = (error ?? {}) as { name?: string; code?: string; message?: string };
  console.error(`[admin] ${action} failed: ${[e.name, e.code, e.message].filter(Boolean).join(' ') || 'unknown error'}`);
}

async function currentAdmin() {
  const user = await getCurrentUser();
  return user?.role === 'admin' ? user : null;
}

const text = (formData: FormData, key: string) => String(formData.get(key) ?? '');

export async function createPaperAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = Object.fromEntries(['subjectCode', 'gradeCode', 'year', 'season', 'editionLocale', 'title'].map((k) => [k, text(formData, k)]));
  const input = { ...values, isPracticePaper: formData.get('isPracticePaper') === 'on' };
  let paperId: string | null = null;
  try {
    const admin = await currentAdmin();
    if (!admin) return { status: 'error', message: 'Please sign in as an admin first.' };
    const result = await createPaper(getAuthContext(), admin, input, getRequestMeta());
    if (result.ok) paperId = result.paperId;
    else if (result.code === 'VALIDATION_FAILED') return { status: 'error', message: 'Please check the highlighted fields.', fields: result.fields, values };
    else if (result.code === 'ALREADY_EXISTS') return { status: 'error', message: 'That paper is already recorded. Open it from the list below.', values };
    else return { status: 'error', message: GENERIC_ERROR, values };
  } catch (error) {
    logFailure('create source paper', error);
    return { status: 'error', message: GENERIC_ERROR, values };
  }
  revalidatePath('/admin/papers');
  redirect(`/admin/papers/${paperId}`);
}

export async function recordGrantAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const paperId = text(formData, 'paperId');
  const values = Object.fromEntries(['grantType', 'scope', 'rightsHolder', 'validFrom', 'validTo', 'evidence'].map((k) => [k, text(formData, k)]));
  try {
    const admin = await currentAdmin();
    if (!admin) return { status: 'error', message: 'Please sign in as an admin first.' };
    const result = await recordGrant(getAuthContext(), admin, paperId, values, getRequestMeta());
    if (result.ok) {
      revalidatePath(`/admin/papers/${paperId}`);
      revalidatePath('/admin/papers');
      return { status: 'success', message: 'Grant recorded.' };
    }
    if (result.code === 'VALIDATION_FAILED') return { status: 'error', message: 'Please check the highlighted fields. Nothing was saved.', fields: result.fields, values };
    return { status: 'error', message: 'This paper no longer exists.' };
  } catch (error) {
    logFailure('record rights grant', error);
    return { status: 'error', message: GENERIC_ERROR, values };
  }
}

export async function revokeGrantAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const paperId = text(formData, 'paperId');
  try {
    const admin = await currentAdmin();
    if (!admin) return { status: 'error', message: 'Please sign in as an admin first.' };
    const result = await revokeGrant(getAuthContext(), admin, text(formData, 'grantId'), text(formData, 'reason'), getRequestMeta());
    if (result.ok) {
      revalidatePath(`/admin/papers/${paperId}`);
      revalidatePath('/admin/papers');
      return { status: 'success' };
    }
    if (result.code === 'REASON_REQUIRED') return { status: 'error', message: 'Write why this grant is revoked. It is kept in the history.', fields: { reason: 'Enter a reason.' } };
    if (result.code === 'ALREADY_REVOKED') return { status: 'error', message: 'This grant was already revoked. Reload the page.' };
    return { status: 'error', message: 'This grant no longer exists.' };
  } catch (error) {
    logFailure('revoke rights grant', error);
    return { status: 'error', message: GENERIC_ERROR };
  }
}
