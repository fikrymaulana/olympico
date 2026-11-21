'use client';

import { useFormStatus } from 'react-dom';

/** Sign-out button with a pending state, so a slow sign-out is not clicked twice. */
export function SignOutButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-disabled={pending}
      className="piece-press min-h-[48px] px-5 py-2 text-base font-medium"
    >
      {pending ? 'Signing out…' : 'Sign out'}
    </button>
  );
}
