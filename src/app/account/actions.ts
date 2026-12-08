'use server';

import { revalidatePath } from 'next/cache';
import type { FormState } from '@/components/auth/form-parts';
import { getAuthContext, getCurrentUser, getRequestMeta } from '@/lib/auth/session';
import { cancelInvitation, inviteChild, MAX_PENDING_INVITATIONS } from '@/lib/family/service';

const GENERIC_ERROR = 'Something went wrong on our side. Please try again in a moment.';

function logFailure(action: string, error: unknown) {
  const e = (error ?? {}) as { name?: string; code?: string; message?: string };
  console.error(`[family] ${action} failed: ${[e.name, e.code, e.message].filter(Boolean).join(' ') || 'unknown error'}`);
}

export async function inviteAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const input = {
    firstName: String(formData.get('firstName') ?? ''),
    lastName: String(formData.get('lastName') ?? ''),
    email: String(formData.get('email') ?? ''),
    gradeCode: String(formData.get('gradeCode') ?? ''),
    consent: formData.get('consent') === 'on' ? 'on' : undefined,
  };
  const values = { firstName: input.firstName, lastName: input.lastName, email: input.email, gradeCode: input.gradeCode };
  try {
    const parent = await getCurrentUser();
    if (!parent || parent.role !== 'parent') return { status: 'error', message: 'Please sign in as a parent first.' };
    const result = await inviteChild(getAuthContext(), parent, input, getRequestMeta());
    if (result.ok) {
      revalidatePath('/account');
      return {
        status: 'success',
        values: { email: input.email.trim().toLowerCase(), firstName: input.firstName.trim(), ...(result.joinLink ? { joinLink: result.joinLink } : {}) },
      };
    }
    switch (result.code) {
      case 'VALIDATION_FAILED':
        return { status: 'error', message: 'Please check the highlighted fields.', fields: result.fields, values };
      case 'EMAIL_IN_USE':
        return { status: 'error', message: 'That email address already has a Olympico account. Use a different address for your child.', fields: { email: 'Already used by another account.' }, values };
      case 'ALREADY_INVITED':
        return { status: 'error', message: 'You already sent an invitation to that address. It is listed under "Waiting to join".', values };
      case 'TOO_MANY_PENDING':
        return { status: 'error', message: `You have ${MAX_PENDING_INVITATIONS} invitations waiting. Cancel one before sending another.`, values };
      case 'RATE_LIMITED':
        return { status: 'error', message: 'Too many invitations in a short time. Please try again later.', values };
      default:
        return { status: 'error', message: 'Please sign in as a parent first.' };
    }
  } catch (error) {
    logFailure('invite', error);
    return { status: 'error', message: GENERIC_ERROR, values };
  }
}

export async function cancelInvitationAction(formData: FormData): Promise<void> {
  try {
    const parent = await getCurrentUser();
    if (!parent) return;
    await cancelInvitation(getAuthContext(), parent, String(formData.get('invitationId') ?? ''));
    revalidatePath('/account');
  } catch (error) {
    logFailure('cancel', error);
  }
}
