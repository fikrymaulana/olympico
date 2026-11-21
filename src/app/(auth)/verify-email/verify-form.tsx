'use client';

import Link from 'next/link';
import { useFormState } from 'react-dom';
import { FormAlert, SubmitButton, initialFormState } from '@/components/auth/form-parts';
import { verifyAction } from '../actions';

// Confirmation needs a button press, not just opening the link, so email
// scanners that pre-open links cannot use up the token.
export function VerifyForm({ token }: { token: string }) {
  const [state, formAction] = useFormState(verifyAction, initialFormState);

  if (state.status === 'success') {
    return (
      <div role="status" aria-live="polite" className="flex flex-col gap-4">
        <h2 className="text-2xl">Email confirmed</h2>
        <p className="text-lg">Your parent account is ready. Sign in to continue.</p>
        <Link href="/signin" className="piece-press inline-flex min-h-[52px] items-center justify-center bg-tangerine px-5 text-lg font-medium text-ink">
          Go to sign in
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <FormAlert state={state} />
      <input type="hidden" name="token" value={token} />
      <p className="text-lg">Press the button to confirm this email address belongs to you.</p>
      <SubmitButton pendingText="Confirming…">Confirm my email</SubmitButton>
      {state.status === 'error' && (
        <p className="text-base">
          You can request a new link from the{' '}
          <Link href="/signin" className="underline decoration-2 underline-offset-2">
            sign-in page
          </Link>
          .
        </p>
      )}
    </form>
  );
}
