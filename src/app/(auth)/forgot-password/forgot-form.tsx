'use client';

import { useFormState } from 'react-dom';
import { Field, FormAlert, SubmitButton, initialFormState } from '@/components/auth/form-parts';
import { forgotPasswordAction } from '../actions';

export function ForgotPasswordForm() {
  const [state, formAction] = useFormState(forgotPasswordAction, initialFormState);
  if (state.status === 'success') {
    return (
      <div role="status" className="flex flex-col gap-3 text-lg leading-relaxed">
        <p>
          If <strong>{state.values?.email}</strong> belongs to a Olympico parent or student account, a link is on its way. It works once, for 60 minutes.
        </p>
        <p className="text-base">No email after a few minutes? Check the spam folder, or ask again a little later.</p>
      </div>
    );
  }
  return (
    <form action={formAction} noValidate className="flex flex-col gap-5">
      <FormAlert state={state} />
      <Field label="Email address" name="email" type="email" autoComplete="email" error={state.fields?.email} defaultValue={state.values?.email} />
      <SubmitButton pendingText="Sending…">Send me a reset link</SubmitButton>
    </form>
  );
}
