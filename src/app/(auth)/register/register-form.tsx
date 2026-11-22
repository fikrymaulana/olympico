'use client';

import Link from 'next/link';
import { useFormState } from 'react-dom';
import { Field, FormAlert, SubmitButton, initialFormState } from '@/components/auth/form-parts';
import { registerAction } from '../actions';

export function RegisterForm({ inviteRequired, emailEnabled, initialCode }: { inviteRequired: boolean; emailEnabled: boolean; initialCode: string }) {
  const [state, formAction] = useFormState(registerAction, initialFormState);

  if (state.status === 'success') {
    return (
      <div role="status" aria-live="polite">
        <h2 className="text-2xl">Check your email</h2>
        <p className="mt-2 text-lg leading-relaxed">
          We sent a link to <strong className="font-medium">{state.values?.email}</strong>. Open it to confirm your email
          address, then sign in. The link works for 24 hours.
        </p>
        <p className="mt-4 text-base text-ink-soft">
          Nothing arrived after a few minutes? Check your spam folder, or{' '}
          <Link href="/signin" className="underline decoration-2 underline-offset-2">
            go to sign in
          </Link>{' '}
          to send a new link.
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} noValidate className="flex flex-col gap-5">
      <FormAlert state={state} />
      {inviteRequired && (
        <Field
          label="Sign-up code"
          name="inviteCode"
          autoComplete="off"
          hint="12 letters and numbers from the person who invited you. Dashes and spaces do not matter."
          error={state.fields?.inviteCode}
          defaultValue={state.values?.inviteCode ?? initialCode}
        />
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="First name" name="firstName" autoComplete="given-name" error={state.fields?.firstName} defaultValue={state.values?.firstName} />
        <Field label="Last name" name="lastName" autoComplete="family-name" error={state.fields?.lastName} defaultValue={state.values?.lastName} />
      </div>
      <Field
        label="Email address"
        name="email"
        type="email"
        autoComplete="email"
        hint={emailEnabled ? undefined : 'You sign in with this address. Check it carefully: we do not send a confirmation email.'}
        error={state.fields?.email}
        defaultValue={state.values?.email}
      />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters, with an uppercase letter, a lowercase letter and a number."
        error={state.fields?.password}
      />
      <p className="text-sm text-ink-soft">
        By creating an account you agree to how we handle your data, described in our{' '}
        <Link href="/privacy" className="underline decoration-2 underline-offset-2">
          draft privacy notice
        </Link>
        .
      </p>
      <SubmitButton pendingText="Creating your account…">Create parent account</SubmitButton>
    </form>
  );
}
