'use client';

import { useId } from 'react';
import { useFormState, useFormStatus } from 'react-dom';
import { FormAlert, initialFormState } from '@/components/auth/form-parts';
import { transitionAction } from '@/app/admin/actions';
import type { TransitionAction } from '@/lib/admin/questions';
import { ACTION_LABEL } from './status';

function StepButton({ action }: { action: TransitionAction }) {
  const { pending, data } = useFormStatus();
  const mine = pending && data?.get('action') === action;
  return (
    <button
      type="submit" name="action" value={action} disabled={pending} aria-disabled={pending}
      className={`piece-press min-h-[48px] px-4 py-2 text-base font-medium`}
    >
      {mine ? 'Working…' : ACTION_LABEL[action]}
    </button>
  );
}

/** The next steps in the publication workflow. Withdrawing needs a written reason. */
export function StatusActions({ questionId, actions }: { questionId: string; actions: TransitionAction[] }) {
  const [state, formAction] = useFormState(transitionAction, initialFormState);
  const reasonId = useId();
  const forward = actions.filter((a) => a !== 'withdraw' && a !== 'return_to_draft');
  const other = actions.filter((a) => a === 'return_to_draft');
  const canWithdraw = actions.includes('withdraw');

  if (actions.length === 0) return null;
  return (
    <div className="flex flex-col gap-4">
      <FormAlert state={state} />
      {(forward.length > 0 || other.length > 0) && (
        <form action={formAction} className="flex flex-wrap gap-3">
          <input type="hidden" name="questionId" value={questionId} />
          {forward.map((a) => <StepButton key={a} action={a} />)}
          {other.map((a) => <StepButton key={a} action={a} />)}
        </form>
      )}
      {canWithdraw && (
        <form action={formAction} className={`flex flex-col gap-2 ${forward.length + other.length > 0 ? 'border-t-2 border-dashed border-ink pt-4' : ''}`}>
          <input type="hidden" name="questionId" value={questionId} />
          <label htmlFor={reasonId} className="text-base font-medium">Reason for withdrawing</label>
          <input
            id={reasonId} name="reason" maxLength={500} aria-invalid={state.fields?.reason ? true : undefined}
            className={`min-h-[48px] rounded-field border-2 bg-white px-3 text-base ${state.fields?.reason ? 'border-wrong' : 'border-ink'}`}
          />
          <p className="text-sm text-ink-soft">Children stop seeing the question straight away. The reason is kept in its history.</p>
          <div><StepButton action="withdraw" /></div>
        </form>
      )}
    </div>
  );
}
