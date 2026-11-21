'use client';

import { useFormState } from 'react-dom';
import { Field, FormAlert, SubmitButton, initialFormState } from '@/components/auth/form-parts';
import { acceptInvitationAction } from './actions';

export function JoinForm({ token, email }: { token: string; email: string }) {
  const [state, formAction] = useFormState(acceptInvitationAction, initialFormState);
  return (
    <form action={formAction} noValidate className="flex flex-col gap-5">
      <FormAlert state={state} />
      <input type="hidden" name="token" value={token} />
      <div className="flex flex-col gap-1.5">
        <p className="text-base font-medium">Your sign-in email</p>
        <p className="rounded-field border-2 border-dashed border-ink bg-paper px-3 py-3 text-base">{email}</p>
      </div>
      {/* Lets password managers save the email with the new password. */}
      <input type="email" name="username" value={email} autoComplete="username" readOnly hidden />
      <Field
        label="Choose a password"
        name="password"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters, with an uppercase letter, a lowercase letter and a number."
        error={state.fields?.password}
      />
      <SubmitButton pendingText="Setting up your account…">Start learning</SubmitButton>
    </form>
  );
}
