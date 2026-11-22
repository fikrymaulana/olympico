'use client';

import { useEffect, useRef } from 'react';
import { useFormState, useFormStatus } from 'react-dom';
import { FormAlert, initialFormState } from '@/components/auth/form-parts';
import { CopyValue } from '@/components/ui/copy-value';
import { createInviteAction, findAccountAction, resetLinkAction } from '@/app/admin/pilot-actions';

const control = (error?: string) =>
  `min-h-[48px] w-full rounded-field border-2 bg-white px-3 text-base text-ink ${error ? 'border-wrong' : 'border-ink'}`;

function Submit({ children, pendingText, primary = false }: { children: string; pendingText: string; primary?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-disabled={pending} className={`piece-press min-h-[48px] px-5 py-2 text-base font-medium ${primary ? 'bg-tangerine' : ''}`}>
      {pending ? pendingText : children}
    </button>
  );
}

// ==================== Sign-up codes ====================

export function CreateInviteForm() {
  const [state, formAction] = useFormState(createInviteAction, initialFormState);
  const formRef = useRef<HTMLFormElement>(null);
  const f = state.fields ?? {};
  const v = state.values ?? {};
  useEffect(() => {
    if (state.status === 'success') formRef.current?.reset();
  }, [state]);

  return (
    <div className="flex flex-col gap-5">
      {state.status === 'success' && v.code && (
        <div role="status" className="flex flex-col gap-4 rounded-field border-2 border-correct bg-correct-tint px-4 py-4">
          <p className="text-lg font-medium text-correct">Code ready{v.note ? ` for ${v.note}` : ''}</p>
          <p className="text-base">
            It is shown only now: copy it before leaving this page. It works once, until {v.expires}.
            Give the family the code, or the sign-up link, which has the code filled in.
          </p>
          <CopyValue value={v.code} label="Copy code" large />
          <CopyValue value={v.link!} label="Copy sign-up link" />
        </div>
      )}
      <form ref={formRef} action={formAction} className="flex flex-col gap-4" noValidate>
        <FormAlert state={state.status === 'error' ? state : initialFormState} />
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
          <label className="flex flex-col gap-1.5 text-base font-medium">
            Who it is for (optional)
            <input name="note" maxLength={80} defaultValue={state.status === 'error' ? v.note : undefined} aria-invalid={f.note ? true : undefined} aria-describedby="invite-note-hint" className={control(f.note)} />
            <span id="invite-note-hint" className="text-sm font-normal text-ink-soft">Your own reminder, for example &ldquo;Pilot family 4&rdquo;. Families never see it.</span>
            {f.note && <span className="text-sm font-normal text-wrong">{f.note}</span>}
          </label>
          <label className="flex flex-col gap-1.5 text-base font-medium">
            Works for
            <select name="validDays" defaultValue={(state.status === 'error' && v.validDays) || '14'} className={control(f.validDays)}>
              <option value="7">7 days</option>
              <option value="14">14 days</option>
              <option value="30">30 days</option>
            </select>
            {f.validDays && <span className="text-sm font-normal text-wrong">{f.validDays}</span>}
          </label>
        </div>
        <div><Submit primary pendingText="Making the code…">Make a sign-up code</Submit></div>
      </form>
    </div>
  );
}

// ==================== Accounts ====================

function ResetLink({ userId, name }: { userId: string; name: string }) {
  const [state, formAction] = useFormState(resetLinkAction, initialFormState);
  if (state.status === 'success' && state.values?.link) {
    return (
      <div role="status" className="flex flex-col gap-3 rounded-field border-2 border-correct bg-correct-tint px-4 py-4">
        <p className="text-lg font-medium text-correct">Reset link ready for {name}</p>
        <p className="text-base">
          Send it to them yourself. It works once, until {state.values.expires}, and signs them out everywhere when used.
          It is shown only now; making another link stops this one working.
        </p>
        <CopyValue value={state.values.link} label="Copy link" />
      </div>
    );
  }
  return (
    <form action={formAction} className="flex flex-col gap-3">
      <FormAlert state={state} />
      <input type="hidden" name="userId" value={userId} />
      <div><Submit pendingText="Making the link…">Make a password reset link</Submit></div>
    </form>
  );
}

export function FindAccountForm() {
  const [state, formAction] = useFormState(findAccountAction, initialFormState);
  const v = state.values ?? {};
  return (
    <div className="flex flex-col gap-6">
      <form action={formAction} className="flex flex-col gap-4 sm:flex-row sm:items-end" noValidate>
        <label className="flex flex-1 flex-col gap-1.5 text-base font-medium">
          Email address
          <input name="email" type="email" autoComplete="off" defaultValue={v.email} className={control()} />
        </label>
        <Submit primary pendingText="Looking…">Find account</Submit>
      </form>
      <FormAlert state={state.status === 'error' ? state : initialFormState} />
      {state.status === 'success' && v.id && (
        <section aria-label="Account found" className="piece flex flex-col gap-4 p-5" key={v.id}>
          <div>
            <p className="text-xl font-medium">{v.name}</p>
            <p className="break-all text-base text-ink-soft">{v.role} · {v.accountEmail}</p>
          </div>
          <dl className="grid gap-x-6 gap-y-1 text-base sm:grid-cols-[auto_1fr]">
            <dt className="font-medium">Account</dt>
            <dd>{v.active ? (v.confirmed ? 'Active' : 'Active, not confirmed yet (a reset link confirms it)') : 'Turned off'}</dd>
            <dt className="font-medium">Created</dt>
            <dd>{v.created}</dd>
            <dt className="font-medium">Last sign-in</dt>
            <dd>{v.lastSignIn || 'Never'}</dd>
          </dl>
          {v.canReset ? (
            <ResetLink userId={v.id} name={v.name ?? 'this account'} />
          ) : (
            <p className="text-base">
              {v.role === 'Admin' ? 'Admin passwords are reset on the server (docs/DEPLOYMENT.md, step 4).' : 'This account is turned off, so it cannot get a reset link.'}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
