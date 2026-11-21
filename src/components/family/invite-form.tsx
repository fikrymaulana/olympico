'use client';

import Link from 'next/link';
import { useEffect, useId, useRef } from 'react';
import { useFormState } from 'react-dom';
import { Field, FormAlert, SubmitButton, initialFormState } from '@/components/auth/form-parts';
import { inviteAction } from '@/app/account/actions';

const GRADES = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'] as const;

export function InviteForm() {
  const [state, formAction] = useFormState(inviteAction, initialFormState);
  const formRef = useRef<HTMLFormElement>(null);
  const gradeId = useId();
  const consentId = useId();

  // Clear the form after a successful invitation so the next child starts fresh.
  useEffect(() => {
    if (state.status === 'success') formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} noValidate className="flex flex-col gap-5">
      {state.status === 'success' && (
        <p role="status" className="rounded-field border-2 border-correct bg-correct-tint px-4 py-3 text-base text-correct">
          Invitation sent to {state.values?.email}. {state.values?.firstName} can join from the link in that email for 7 days.
        </p>
      )}
      <FormAlert state={state} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Child's first name" name="firstName" autoComplete="off" error={state.fields?.firstName} defaultValue={state.status === 'error' ? state.values?.firstName : undefined} />
        <Field label="Child's last name" name="lastName" autoComplete="off" error={state.fields?.lastName} defaultValue={state.status === 'error' ? state.values?.lastName : undefined} />
      </div>
      <Field
        label="Child's email address"
        name="email"
        type="email"
        autoComplete="off"
        hint="Your child signs in with this address. The invitation link is sent here."
        error={state.fields?.email}
        defaultValue={state.status === 'error' ? state.values?.email : undefined}
      />

      <div className="flex flex-col gap-1.5">
        <label htmlFor={gradeId} className="text-base font-medium">
          Grade
        </label>
        <select
          id={gradeId}
          name="gradeCode"
          defaultValue={state.status === 'error' ? state.values?.gradeCode : ''}
          aria-invalid={state.fields?.gradeCode ? true : undefined}
          aria-describedby={`${gradeId}-hint${state.fields?.gradeCode ? ` ${gradeId}-error` : ''}`}
          className={`min-h-[48px] w-full rounded-field border-2 bg-white px-3 text-base text-ink ${state.fields?.gradeCode ? 'border-wrong' : 'border-ink'}`}
        >
          <option value="" disabled>
            Choose a grade
          </option>
          {GRADES.map((code) => (
            <option key={code} value={code}>
              Primary {code.slice(1)}
            </option>
          ))}
        </select>
        <p id={`${gradeId}-hint`} className="text-sm text-ink-soft">
          Primary 1 has Maths only. Science starts in Primary 2.
        </p>
        {state.fields?.gradeCode && (
          <p id={`${gradeId}-error`} className="text-sm text-wrong">
            {state.fields.gradeCode}
          </p>
        )}
      </div>

      <div className={`rounded-field border-2 px-4 py-3 ${state.fields?.consent ? 'border-wrong' : 'border-dashed border-ink'}`}>
        <div className="flex gap-3">
          <input
            id={consentId}
            name="consent"
            type="checkbox"
            aria-invalid={state.fields?.consent ? true : undefined}
            aria-describedby={state.fields?.consent ? `${consentId}-error` : undefined}
            className="mt-1 h-6 w-6 shrink-0 accent-ink"
          />
          <label htmlFor={consentId} className="text-base leading-relaxed">
            I am this child&apos;s parent or guardian, and I agree that JISMO may store their name, email, grade and
            practice activity to run their account, adapt practice to them, and show me their progress. I can withdraw
            this at any time. (Draft wording, not yet reviewed by a lawyer.{' '}
            <Link href="/privacy" className="underline decoration-2 underline-offset-2">
              How we handle data
            </Link>
            .)
          </label>
        </div>
        {state.fields?.consent && (
          <p id={`${consentId}-error`} className="mt-2 text-sm text-wrong">
            {state.fields.consent}
          </p>
        )}
      </div>

      <SubmitButton pendingText="Sending invitation…">Send invitation</SubmitButton>
    </form>
  );
}
