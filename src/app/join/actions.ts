'use server';

import { redirect } from 'next/navigation';
import type { FormState } from '@/components/auth/form-parts';
import { getAuthContext, getRequestMeta, startSession } from '@/lib/auth/session';
import { acceptInvitation } from '@/lib/family/service';

export async function acceptInvitationAction(_prev: FormState, formData: FormData): Promise<FormState> {
  let joined = false;
  try {
    const result = await acceptInvitation(
      getAuthContext(),
      formData.get('token'),
      { password: String(formData.get('password') ?? '') },
      getRequestMeta(),
    );
    if (result.ok) {
      await startSession(result.userId);
      joined = true;
    } else if (result.code === 'VALIDATION_FAILED') {
      return { status: 'error', message: 'Your password needs a little more.', fields: result.fields };
    } else if (result.code === 'RATE_LIMITED') {
      return { status: 'error', message: 'Too many tries. Please wait a while and try again.' };
    } else if (result.code === 'EMAIL_IN_USE') {
      return { status: 'error', message: 'This email already has an account. Try signing in instead.' };
    } else {
      return { status: 'error', message: 'This invitation has expired or was already used. Ask your parent to send a new one.' };
    }
  } catch (error) {
    const e = (error ?? {}) as { name?: string; code?: string; message?: string };
    console.error(`[family] accept failed: ${[e.name, e.code, e.message].filter(Boolean).join(' ') || 'unknown error'}`);
    return { status: 'error', message: 'Something went wrong on our side. Please try again in a moment.' };
  }
  if (joined) redirect('/student');
  return { status: 'idle' };
}
