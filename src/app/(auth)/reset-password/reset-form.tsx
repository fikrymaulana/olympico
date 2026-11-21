'use client';

import Link from 'next/link';
import { useFormState } from 'react-dom';
import { Field, FormAlert, SubmitButton, initialFormState } from '@/components/auth/form-parts';
import { resetPasswordAction } from '../actions';

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction] = useFormState(resetPasswordAction, initialFormState);
  if (state.values?.expired === 'true') {
    return (
      <div className="flex flex-col gap-4">
        <FormAlert state={state} />
        <Link href="/forgot-password" className="piece-press inline-flex min-h-[52px] items-center justify-center bg-tangerine px-5 py-3 text-lg font-medium">
          Ask for a new link
        </Link>
      </div>
    );
  }
  return (
    <form action={formAction} noValidate className="flex flex-col gap-5">
      <input type="hidden" name="token" value={token} />
      <FormAlert state={state} />
      <Field
        label="New password" name="password" type="password" autoComplete="new-password" error={state.fields?.password}
        hint="At least 8 characters, with an uppercase letter, a lowercase letter and a number."
      />
      <p className="text-base">Saving signs this account out on every device. Then sign in with the new password.</p>
      <SubmitButton pendingText="Saving…">Save new password</SubmitButton>
    </form>
  );
}
