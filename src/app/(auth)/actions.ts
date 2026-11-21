'use server';

import { redirect } from 'next/navigation';
import type { FormState } from '@/components/auth/form-parts';
import { authenticate, registerParent, resendVerification, verifyEmail } from '@/lib/auth/service';
import { endSession, getAuthContext, getRequestMeta, startSession } from '@/lib/auth/session';

const GENERIC_ERROR = 'Something went wrong on our side. Please try again in a moment.';

function minutes(seconds: number) {
  const m = Math.max(1, Math.ceil(seconds / 60));
  return `${m} minute${m === 1 ? '' : 's'}`;
}

// Log the failure without personal data (no emails, names or form values).
function logFailure(action: string, error: unknown) {
  const e = (error ?? {}) as { name?: string; code?: string; message?: string };
  const detail = [e.name, e.code, e.message].filter(Boolean).join(' ') || 'unknown error';
  console.error(`[auth] ${action} failed: ${detail}`);
}

export async function registerAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const input = {
    firstName: String(formData.get('firstName') ?? ''),
    lastName: String(formData.get('lastName') ?? ''),
    email: String(formData.get('email') ?? ''),
    password: String(formData.get('password') ?? ''),
  };
  const values = { firstName: input.firstName, lastName: input.lastName, email: input.email };
  try {
    const result = await registerParent(getAuthContext(), input, getRequestMeta());
    if (result.ok) return { status: 'success', values: { email: input.email.trim().toLowerCase() } };
    if (result.code === 'VALIDATION_FAILED') {
      return { status: 'error', message: 'Please check the highlighted fields.', fields: result.fields, values };
    }
    return { status: 'error', message: `Too many sign-up attempts. Please try again in ${minutes(result.retryAfterSeconds)}.`, values };
  } catch (error) {
    logFailure('register', error);
    return { status: 'error', message: GENERIC_ERROR, values };
  }
}

export async function signInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const input = { email: String(formData.get('email') ?? ''), password: String(formData.get('password') ?? '') };
  const values = { email: input.email };
  let destination: string | null = null;
  try {
    const result = await authenticate(getAuthContext(), input, getRequestMeta());
    if (result.ok) {
      await startSession(result.userId);
      destination = result.role === 'student' ? '/student' : result.role === 'admin' ? '/admin' : '/account';
    } else if (result.code === 'VALIDATION_FAILED') {
      return { status: 'error', message: 'Please check the highlighted fields.', fields: result.fields, values };
    } else if (result.code === 'INVALID_CREDENTIALS') {
      return { status: 'error', message: 'That email and password do not match an account.', values };
    } else if (result.code === 'EMAIL_NOT_VERIFIED') {
      return { status: 'error', message: 'Please confirm your email address first. We can send you a new link.', values: { ...values, unverified: 'true' } };
    } else if (result.code === 'ACCOUNT_DISABLED') {
      return { status: 'error', message: 'This account is turned off. Please contact JISMO support.', values };
    } else if (result.code === 'RATE_LIMITED') {
      return { status: 'error', message: `Too many sign-in attempts. Please try again in ${minutes(result.retryAfterSeconds)}.`, values };
    }
  } catch (error) {
    logFailure('sign-in', error);
    return { status: 'error', message: GENERIC_ERROR, values };
  }
  if (destination) redirect(destination); // outside try: redirect works by throwing
  return { status: 'idle' };
}

export async function resendAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get('email') ?? '');
  try {
    const result = await resendVerification(getAuthContext(), email);
    if (result.ok) return { status: 'success', values: { email } };
    if (result.code === 'VALIDATION_FAILED') return { status: 'error', message: result.fields.email ?? 'Enter a valid email address.', values: { email } };
    return { status: 'error', message: `Too many requests. Please try again in ${minutes(result.retryAfterSeconds)}.`, values: { email } };
  } catch (error) {
    logFailure('resend', error);
    return { status: 'error', message: GENERIC_ERROR, values: { email } };
  }
}

export async function verifyAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const result = await verifyEmail(getAuthContext(), formData.get('token'), getRequestMeta());
    if (result.ok) return { status: 'success' };
    if (result.code === 'RATE_LIMITED') return { status: 'error', message: 'Too many attempts. Please try again later.' };
    return { status: 'error', message: 'This link has expired or was already used.' };
  } catch (error) {
    logFailure('verify', error);
    return { status: 'error', message: GENERIC_ERROR };
  }
}

export async function signOutAction(): Promise<void> {
  try {
    await endSession();
  } catch (error) {
    logFailure('sign-out', error);
  }
  redirect('/signin?signed_out=1');
}
