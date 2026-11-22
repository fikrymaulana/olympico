'use server';

/**
 * Admin actions for the pilot (T-705, ADR 0016): sign-up codes, and looking
 * up an account to make a password reset link. Email addresses travel in the
 * form body only, never in the page address.
 */

import { revalidatePath } from 'next/cache';
import type { FormState } from '@/components/auth/form-parts';
import { getAuthContext, getCurrentUser, getRequestMeta } from '@/lib/auth/session';
import { cancelSignupInvitation, createSignupInvitation } from '@/lib/auth/signup-invitations';
import { createAdminResetLink, findAccountByEmail } from '@/lib/admin/accounts';

const GENERIC_ERROR = 'Something went wrong on our side. Nothing was saved. Please try again.';
const dateTime = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

function logFailure(action: string, error: unknown) {
  const e = (error ?? {}) as { name?: string; code?: string; message?: string };
  console.error(`[admin] ${action} failed: ${[e.name, e.code, e.message].filter(Boolean).join(' ') || 'unknown error'}`);
}

async function currentAdmin() {
  const user = await getCurrentUser();
  return user?.role === 'admin' ? user : null;
}

export async function createInviteAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = { note: String(formData.get('note') ?? ''), validDays: String(formData.get('validDays') ?? '') };
  try {
    const admin = await currentAdmin();
    if (!admin) return { status: 'error', message: 'Please sign in as an admin first.' };
    const ctx = getAuthContext();
    const result = await createSignupInvitation(ctx, admin, values, getRequestMeta());
    if (!result.ok) {
      if (result.code === 'VALIDATION_FAILED') return { status: 'error', message: 'Please check the highlighted fields.', fields: result.fields, values };
      return { status: 'error', message: 'Please sign in as an admin first.' };
    }
    revalidatePath('/admin/invitations');
    return {
      status: 'success',
      values: {
        code: result.code,
        link: `${ctx.appUrl}/register?code=${encodeURIComponent(result.code)}`,
        expires: dateTime.format(result.expiresAt),
        note: values.note.trim(),
      },
    };
  } catch (error) {
    logFailure('create sign-up code', error);
    return { status: 'error', message: GENERIC_ERROR, values };
  }
}

export async function cancelInviteAction(formData: FormData): Promise<void> {
  try {
    const admin = await currentAdmin();
    if (!admin) return;
    await cancelSignupInvitation(getAuthContext(), admin, String(formData.get('invitationId') ?? ''), getRequestMeta());
    revalidatePath('/admin/invitations');
  } catch (error) {
    logFailure('cancel sign-up code', error);
  }
}

const ROLE_LABEL = { parent: 'Parent', student: 'Student', admin: 'Admin' } as const;

export async function findAccountAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get('email') ?? '');
  try {
    const admin = await currentAdmin();
    if (!admin) return { status: 'error', message: 'Please sign in as an admin first.' };
    const account = await findAccountByEmail(getAuthContext().db, admin, email);
    if (!account) return { status: 'error', message: 'No account uses that email address. Check the spelling.', values: { email } };
    return {
      status: 'success',
      values: {
        email,
        id: account.id,
        accountEmail: account.email,
        name: `${account.firstName} ${account.lastName}`,
        role: ROLE_LABEL[account.role],
        canReset: account.role !== 'admin' && account.isActive ? 'yes' : '',
        active: account.isActive ? 'yes' : '',
        confirmed: account.emailVerified ? 'yes' : '',
        created: dateTime.format(account.createdAt),
        lastSignIn: account.lastLoginAt ? dateTime.format(account.lastLoginAt) : '',
      },
    };
  } catch (error) {
    logFailure('find account', error);
    return { status: 'error', message: GENERIC_ERROR, values: { email } };
  }
}

export async function resetLinkAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const admin = await currentAdmin();
    if (!admin) return { status: 'error', message: 'Please sign in as an admin first.' };
    const ctx = getAuthContext();
    const meta = getRequestMeta();
    const result = await createAdminResetLink(ctx.db, admin, String(formData.get('userId') ?? ''), { appUrl: ctx.appUrl, ip: meta.ip, userAgent: meta.userAgent });
    if (!result.ok) {
      return { status: 'error', message: result.code === 'NOT_FOUND' ? 'That account no longer exists.' : 'Admin accounts and turned-off accounts cannot get a reset link here.' };
    }
    return { status: 'success', values: { link: result.link, expires: dateTime.format(result.expiresAt) } };
  } catch (error) {
    logFailure('make reset link', error);
    return { status: 'error', message: GENERIC_ERROR };
  }
}
