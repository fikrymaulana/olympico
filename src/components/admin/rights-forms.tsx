'use client';

import { useEffect, useState } from 'react';
import { useFormState, useFormStatus } from 'react-dom';
import { FormAlert, initialFormState } from '@/components/auth/form-parts';
import { createPaperAction, recordGrantAction, revokeGrantAction } from '@/app/admin/rights-actions';
import { useUnsavedGuard } from './use-unsaved-guard';

const control = (error?: string) =>
  `min-h-[48px] w-full rounded-field border-2 bg-white px-3 text-base text-ink ${error ? 'border-wrong' : 'border-ink'}`;

function ErrorText({ error }: { error?: string }) {
  return error ? <span className="text-sm font-normal text-wrong">{error}</span> : null;
}

function Submit({ children, pendingText, primary = false }: { children: string; pendingText: string; primary?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-disabled={pending} className={`piece-press min-h-[48px] px-5 py-2 text-base font-medium ${primary ? 'bg-tangerine' : ''}`}>
      {pending ? pendingText : children}
    </button>
  );
}

// ==================== New paper ====================

export function CreatePaperForm() {
  const [state, formAction] = useFormState(createPaperAction, initialFormState);
  const f = state.fields ?? {};
  const v = state.values ?? {};
  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      <FormAlert state={state} />
      <label className="flex flex-col gap-1.5 text-base font-medium">
        Title, as printed on the paper
        <input name="title" defaultValue={v.title} maxLength={160} aria-invalid={f.title ? true : undefined} className={control(f.title)} />
        <ErrorText error={f.title} />
      </label>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="flex flex-col gap-1.5 text-base font-medium">
          Subject
          <select name="subjectCode" defaultValue={v.subjectCode ?? 'MA'} className={control(f.subjectCode)}>
            <option value="MA">Mathematics</option>
            <option value="SC">Science</option>
          </select>
          <ErrorText error={f.subjectCode} />
        </label>
        <label className="flex flex-col gap-1.5 text-base font-medium">
          Grade
          <select name="gradeCode" defaultValue={v.gradeCode ?? 'P1'} aria-invalid={f.gradeCode ? true : undefined} className={control(f.gradeCode)}>
            {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={`P${n}`}>Primary {n}</option>)}
          </select>
          <ErrorText error={f.gradeCode} />
        </label>
        <label className="flex flex-col gap-1.5 text-base font-medium">
          Year
          <input name="year" type="number" inputMode="numeric" min={2000} max={2100} defaultValue={v.year} aria-invalid={f.year ? true : undefined} className={control(f.year)} />
          <ErrorText error={f.year} />
        </label>
        <label className="flex flex-col gap-1.5 text-base font-medium">
          Season
          <select name="season" defaultValue={v.season ?? 'autumn'} className={control(f.season)}>
            <option value="spring">Spring</option>
            <option value="autumn">Autumn</option>
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-base font-medium">
          Language of the paper
          <select name="editionLocale" defaultValue={v.editionLocale ?? 'en'} className={control(f.editionLocale)}>
            <option value="en">English</option>
            <option value="id">Indonesian</option>
          </select>
        </label>
        <label className="flex min-h-[48px] items-center gap-3 self-end text-base font-medium">
          <input name="isPracticePaper" type="checkbox" className="h-6 w-6 shrink-0 accent-ink" />
          Practice paper (not a past exam)
        </label>
      </div>
      <div><Submit primary pendingText="Saving…">Record paper</Submit></div>
    </form>
  );
}

// ==================== Record a grant ====================

export function RecordGrantForm({ paperId }: { paperId: string }) {
  const [state, formAction] = useFormState(recordGrantAction, initialFormState);
  const [scope, setScope] = useState('internal_review');
  const [dirty, setDirty] = useState(false);
  const [formKey, setFormKey] = useState(0);
  useEffect(() => {
    if (state.status === 'success') { setDirty(false); setScope('internal_review'); setFormKey((k) => k + 1); }
  }, [state]);
  useUnsavedGuard(dirty);
  const f = state.fields ?? {};
  const v = state.status === 'error' ? state.values ?? {} : {};
  const forStudents = scope !== 'internal_review';

  return (
    <form key={formKey} action={formAction} onChange={() => setDirty(true)} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="paperId" value={paperId} />
      <FormAlert state={state} />
      {state.status === 'success' && !dirty && (
        <p role="status" className="rounded-field border-2 border-correct bg-correct-tint px-4 py-3 text-base text-correct">{state.message}</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-base font-medium">
          Who may see questions from this paper
          <select name="scope" value={scope} onChange={(e) => setScope(e.target.value)} className={control(f.scope)}>
            <option value="internal_review">Admins only (internal review)</option>
            <option value="enrolled_students">Signed-in students and parents</option>
            <option value="public">Anyone, including visitors</option>
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-base font-medium">
          Kind of right
          <select name="grantType" defaultValue={v.grantType ?? 'unknown'} aria-invalid={f.grantType ? true : undefined} className={control(f.grantType)}>
            <option value="unknown">Unknown</option>
            <option value="owned">We own it</option>
            <option value="licensed">Licensed to us</option>
            <option value="written_permission">Written permission</option>
          </select>
          <ErrorText error={f.grantType} />
        </label>
      </div>
      <label className="flex flex-col gap-1.5 text-base font-medium">
        Rights holder{forStudents ? '' : ' (optional for internal review)'}
        <input name="rightsHolder" defaultValue={v.rightsHolder} maxLength={200} aria-invalid={f.rightsHolder ? true : undefined} className={control(f.rightsHolder)} />
        <ErrorText error={f.rightsHolder} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-base font-medium">
          Valid from (optional)
          <input name="validFrom" type="date" defaultValue={v.validFrom} aria-invalid={f.validFrom ? true : undefined} className={control(f.validFrom)} />
          <ErrorText error={f.validFrom} />
        </label>
        <label className="flex flex-col gap-1.5 text-base font-medium">
          Valid until (empty means no end date)
          <input name="validTo" type="date" defaultValue={v.validTo} aria-invalid={f.validTo ? true : undefined} className={control(f.validTo)} />
          <ErrorText error={f.validTo} />
        </label>
      </div>
      <label className="flex flex-col gap-1.5 text-base font-medium">
        Evidence{forStudents ? '' : ' (optional for internal review)'}
        <textarea name="evidence" rows={2} defaultValue={v.evidence} maxLength={1000} aria-invalid={f.evidence ? true : undefined} className={`${control(f.evidence)} py-2`} />
        <span className="text-sm font-normal text-ink-soft">What the permission is and where the document is kept, for example: licence letter of 1 May 2026, stored in the company drive under Legal/JISMO.</span>
        <ErrorText error={f.evidence} />
      </label>
      {forStudents && (
        <p className="text-base">Once saved, published questions from this paper become visible to students straight away, for as long as the grant is valid.</p>
      )}
      <div><Submit primary pendingText="Saving…">Record grant</Submit></div>
    </form>
  );
}

// ==================== Revoke ====================

export function RevokeGrantForm({ paperId, grantId, label }: { paperId: string; grantId: string; label: string }) {
  const [state, formAction] = useFormState(revokeGrantAction, initialFormState);
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} aria-label={`Revoke grant: ${label}`} className="piece-press min-h-[44px] px-4 py-1 text-base font-medium">
        Revoke
      </button>
    );
  }
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="paperId" value={paperId} />
      <input type="hidden" name="grantId" value={grantId} />
      <FormAlert state={state} />
      <label className="flex flex-col gap-1.5 text-base font-medium">
        Why is this grant revoked?
        <input name="reason" maxLength={500} aria-invalid={state.fields?.reason ? true : undefined} className={control(state.fields?.reason)} autoFocus />
      </label>
      <p className="text-sm text-ink-soft">If no other current grant allows it, students stop seeing this paper&apos;s questions straight away.</p>
      <div className="flex flex-wrap gap-3">
        <Submit pendingText="Revoking…">Revoke grant</Submit>
        <button type="button" onClick={() => setOpen(false)} className="min-h-[44px] px-2 text-base font-medium underline decoration-2 underline-offset-4">Cancel</button>
      </div>
    </form>
  );
}
