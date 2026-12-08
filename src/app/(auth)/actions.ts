'use server';

import { redirect } from 'next/navigation';
import type { FormState } from '@/components/auth/form-parts';
import { authenticate, registerParent, resendVerification, verifyEmail } from '@/lib/auth/service';
import { endSession, getAuthContext, getRequestMeta, startSession } from '@/lib/auth/session';
import { requestPasswordReset, resetPassword } from '@/lib/auth/password-reset';
import { isEmailEnabled } from '@/lib/email/mailer';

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
    inviteCode: String(formData.get('inviteCode') ?? ''),
  };
  const values = { firstName: input.firstName, lastName: input.lastName, email: input.email, inviteCode: input.inviteCode };
  let signedIn = false;
  try {
    const result = await registerParent(getAuthContext(), input, getRequestMeta());
    if (result.ok && result.emailConfirmed) {
      // Email turned off (ADR 0016): the sign-up code confirmed the account, so sign straight in.
      await startSession(result.userId);
      signedIn = true;
    } else if (result.ok) {
      return { status: 'success', values: { email: input.email.trim().toLowerCase() } };
    } else if (result.code === 'INVITE_INVALID') {
      return {
        status: 'error',
        message: 'That sign-up code does not work. It may be mistyped, already used, cancelled or expired. Ask the person who invited you for a new one.',
        fields: { inviteCode: 'This code does not work.' },
        values,
      };
    } else if (result.code === 'VALIDATION_FAILED') {
      return { status: 'error', message: 'Please check the highlighted fields.', fields: result.fields, values };
    } else if (result.code === 'EMAIL_IN_USE') {
      return {
        status: 'error',
        message: 'We could not register this email address because it already has a Olympico account. Sign in instead, or use "Forgot your password?" on the sign-in page.',
        fields: { email: 'Unable to register with this email address.' },
        values,
      };
    } else {
      return { status: 'error', message: `Too many sign-up attempts. Please try again in ${minutes(result.retryAfterSeconds)}.`, values };
    }
  } catch (error) {
    logFailure('register', error);
    return { status: 'error', message: GENERIC_ERROR, values };
  }
  if (signedIn) redirect('/account'); // outside try: redirect works by throwing
  return { status: 'idle' };
}

export async function signInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const input = { email: String(formData.get('email') ?? ''), password: String(formData.get('password') ?? '') };
  const values = { email: input.email, remember: formData.get('remember') === 'on' ? 'on' : '' };
  let destination: string | null = null;
  try {
    const result = await authenticate(getAuthContext(), input, getRequestMeta());
    if (result.ok) {
      await startSession(result.userId, { remember: formData.get('remember') === 'on' });
      destination = result.role === 'student' ? '/student' : result.role === 'admin' ? '/admin' : '/account';
    } else if (result.code === 'VALIDATION_FAILED') {
      return { status: 'error', message: 'Please check the highlighted fields.', fields: result.fields, values };
    } else if (result.code === 'INVALID_CREDENTIALS') {
      return { status: 'error', message: 'That email and password do not match an account.', values };
    } else if (result.code === 'EMAIL_NOT_VERIFIED') {
      if (!isEmailEnabled()) {
        return { status: 'error', message: 'This account is not confirmed yet. Please ask the person who invited you to Olympico for a password reset link: using it confirms the account.', values };
      }
      return { status: 'error', message: 'Please confirm your email address first. We can send you a new link.', values: { ...values, unverified: 'true' } };
    } else if (result.code === 'ACCOUNT_DISABLED') {
      return { status: 'error', message: 'This account is turned off. Please contact Olympico support.', values };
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

export async function forgotPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get('email') ?? '');
  try {
    const result = await requestPasswordReset(getAuthContext(), email, getRequestMeta());
    if (result.ok) return { status: 'success', values: { email: email.trim().toLowerCase() } };
    if (result.code === 'VALIDATION_FAILED') return { status: 'error', message: 'Please check the highlighted field.', fields: result.fields, values: { email } };
    return { status: 'error', message: `Too many requests. Please try again in ${minutes(result.retryAfterSeconds)}.`, values: { email } };
  } catch (error) {
    logFailure('password reset request', error);
    return { status: 'error', message: GENERIC_ERROR, values: { email } };
  }
}

export async function resetPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  let done = false;
  try {
    const result = await resetPassword(getAuthContext(), formData.get('token'), { password: String(formData.get('password') ?? '') }, getRequestMeta());
    if (result.ok) done = true;
    else if (result.code === 'VALIDATION_FAILED') return { status: 'error', message: 'Please choose a stronger password.', fields: result.fields };
    else if (result.code === 'RATE_LIMITED') return { status: 'error', message: `Too many attempts. Please try again in ${minutes(result.retryAfterSeconds)}.` };
    else return { status: 'error', message: 'This link has expired or was already used. Ask for a new one.', values: { expired: 'true' } };
  } catch (error) {
    logFailure('password reset', error);
    return { status: 'error', message: GENERIC_ERROR };
  }
  if (done) redirect('/signin?reset=1'); // outside try: redirect works by throwing
  return { status: 'idle' };
}

export async function signOutAction(): Promise<void> {
  try {
    await endSession();
  } catch (error) {
    logFailure('sign-out', error);
  }
  redirect('/signin?signed_out=1');
}
