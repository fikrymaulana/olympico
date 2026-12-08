'use client';

import Link from 'next/link';
import { useId } from 'react';
import { useFormState } from 'react-dom';
import { Field, FormAlert, SubmitButton, initialFormState, type FormState } from '@/components/auth/form-parts';
import { resendAction, signInAction } from '../actions';

function ResendLink({ email }: { email: string }) {
  const [state, formAction] = useFormState(resendAction, initialFormState);
  if (state.status === 'success') {
    return (
      <p role="status" className="text-base">
        If that address belongs to an unconfirmed account, a new link is on its way. It works for 24 hours.
      </p>
    );
  }
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="email" value={email} />
      {state.status === 'error' && (
        <p role="alert" className="text-sm text-wrong">
          {state.message}
        </p>
      )}
      <button type="submit" className="piece-press min-h-[44px] self-start px-4 py-2 text-base font-medium">
        Send a new link
      </button>
    </form>
  );
}

export function SignInForm({ signedOut, passwordReset = false }: { signedOut: boolean; passwordReset?: boolean }) {
  const [state, formAction] = useFormState<FormState, FormData>(signInAction, initialFormState);
  const needsVerification = state.values?.unverified === 'true';
  const rememberId = useId();

  return (
    <div className="flex flex-col gap-5">
      {passwordReset && state.status === 'idle' && (
        <p role="status" className="rounded-field border-2 border-correct bg-correct-tint px-4 py-3 text-base text-correct">
          Your password is changed. Sign in with the new one.
        </p>
      )}
      {signedOut && state.status === 'idle' && (
        <p role="status" className="rounded-field border-2 border-correct bg-correct-tint px-4 py-3 text-base text-correct">
          You are signed out.
        </p>
      )}
      <form action={formAction} noValidate className="flex flex-col gap-5">
        <FormAlert state={state} />
        <Field label="Email address" name="email" type="email" autoComplete="email" error={state.fields?.email} defaultValue={state.values?.email} />
        <Field label="Password" name="password" type="password" autoComplete="current-password" error={state.fields?.password} />
        <div>
          <label htmlFor={rememberId} className="flex min-h-[44px] items-center gap-3 text-base font-medium">
            <input
              id={rememberId} name="remember" type="checkbox" defaultChecked={state.values?.remember === 'on'}
              aria-describedby={`${rememberId}-hint`} className="h-6 w-6 shrink-0 accent-ink"
            />
            Keep me signed in for 30 days
          </label>
          <p id={`${rememberId}-hint`} className="pl-9 text-sm text-ink-soft">Only on a device you do not share. Otherwise you are signed out after 7 days without using Olympico.</p>
        </div>
        <SubmitButton pendingText="Signing in…">Sign in</SubmitButton>
      </form>
      <Link href="/forgot-password" className="inline-flex min-h-[44px] items-center self-start text-base font-medium underline decoration-2 underline-offset-2">
        Forgot your password?
      </Link>
      {needsVerification && state.values?.email && <ResendLink email={state.values.email} />}
    </div>
  );
}
