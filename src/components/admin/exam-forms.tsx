'use client';

import { useEffect, useId, useState } from 'react';
import { useFormState, useFormStatus } from 'react-dom';
import { FormAlert, initialFormState } from '@/components/auth/form-parts';
import { createExamAction, examStatusAction, saveExamQuestionsAction, saveExamSettingsAction } from '@/app/admin/exam-actions';
import type { ExamAction, ExamQuestionRow } from '@/lib/admin/exams';
import { useUnsavedGuard } from './use-unsaved-guard';

const control = (error?: string) =>
  `min-h-[48px] w-full rounded-field border-2 bg-white px-3 text-base text-ink ${error ? 'border-wrong' : 'border-ink'}`;

function Submit({ children, pendingText, primary = false, name, value }: {
  children: string; pendingText: string; primary?: boolean; name?: string; value?: string;
}) {
  const { pending, data } = useFormStatus();
  const mine = pending && (!name || data?.get(name) === value);
  return (
    <button
      type="submit" name={name} value={value} disabled={pending} aria-disabled={pending}
      className={`piece-press min-h-[48px] px-5 py-2 text-base font-medium ${primary ? 'bg-tangerine' : ''}`}
    >
      {mine ? pendingText : children}
    </button>
  );
}

function Success({ message }: { message?: string }) {
  if (!message) return null;
  return <p role="status" className="rounded-field border-2 border-correct bg-correct-tint px-4 py-3 text-base text-correct">{message}</p>;
}

function ErrorText({ error }: { error?: string }) {
  return error ? <span className="text-sm font-normal text-wrong">{error}</span> : null;
}

// ==================== New exam ====================

export function CreateExamForm() {
  const [state, formAction] = useFormState(createExamAction, initialFormState);
  const f = state.fields ?? {};
  const v = state.values ?? {};
  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      <FormAlert state={state} />
      <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <label className="flex flex-col gap-1.5 text-base font-medium">
          Title
          <input name="title" defaultValue={v.title} maxLength={120} required aria-invalid={f.title ? true : undefined} className={control(f.title)} />
          <ErrorText error={f.title} />
        </label>
        <label className="flex flex-col gap-1.5 text-base font-medium">
          Subject
          <select name="subjectCode" defaultValue={v.subjectCode ?? 'MA'} aria-invalid={f.subjectCode ? true : undefined} className={control(f.subjectCode)}>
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
      </div>
      <p className="text-sm text-ink-soft">The exam starts as a draft: 20 minutes, no pausing, answers with explanations afterwards. You choose the questions next.</p>
      <div><Submit primary pendingText="Creating…">Create draft exam</Submit></div>
    </form>
  );
}

// ==================== Rules ====================

export type ExamRules = {
  id: string; title: string; description: string; instructions: string;
  timerMode: 'countdown' | 'untimed'; durationMinutes: number | null;
  pausePolicy: 'not_allowed' | 'limited' | 'unlimited'; maxPauses: number | null; pauseMinutesTotal: number | null;
  reviewMode: 'score_only' | 'answers' | 'answers_and_explanations';
};

export function ExamSettingsForm({ exam }: { exam: ExamRules }) {
  const [state, formAction] = useFormState(saveExamSettingsAction, initialFormState);
  const [timerMode, setTimerMode] = useState(exam.timerMode);
  const [pausePolicy, setPausePolicy] = useState(exam.pausePolicy);
  const [dirty, setDirty] = useState(false);
  useEffect(() => { if (state.status === 'success') setDirty(false); }, [state]);
  useUnsavedGuard(dirty);
  const f = state.fields ?? {};
  const ids = useId();

  return (
    <form action={formAction} onChange={() => setDirty(true)} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="paperId" value={exam.id} />
      <FormAlert state={state} />
      {state.status === 'success' && <Success message={state.message} />}

      <label className="flex flex-col gap-1.5 text-base font-medium">
        Title (children see this)
        <input name="title" defaultValue={exam.title} maxLength={120} aria-invalid={f.title ? true : undefined} className={control(f.title)} />
        <ErrorText error={f.title} />
      </label>
      <label className="flex flex-col gap-1.5 text-base font-medium">
        Description (optional)
        <input name="description" defaultValue={exam.description} maxLength={300} aria-invalid={f.description ? true : undefined} className={control(f.description)} />
        <ErrorText error={f.description} />
      </label>
      <label className="flex flex-col gap-1.5 text-base font-medium">
        Instructions before starting (optional)
        <textarea name="instructions" defaultValue={exam.instructions} rows={2} maxLength={1000} aria-invalid={f.instructions ? true : undefined} className={`${control(f.instructions)} py-2`} />
        <ErrorText error={f.instructions} />
      </label>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="sr-only">Timer</legend>
        <label className="flex flex-col gap-1.5 text-base font-medium">
          Timer
          <select name="timerMode" value={timerMode} onChange={(e) => setTimerMode(e.target.value as typeof timerMode)} className={control()}>
            <option value="countdown">Counts down</option>
            <option value="untimed">No time limit</option>
          </select>
        </label>
        {timerMode === 'countdown' && (
          <label className="flex flex-col gap-1.5 text-base font-medium">
            Minutes
            <input name="durationMinutes" type="number" inputMode="numeric" min={1} max={180} defaultValue={exam.durationMinutes ?? 20} aria-invalid={f.durationMinutes ? true : undefined} className={control(f.durationMinutes)} />
            <ErrorText error={f.durationMinutes} />
          </label>
        )}
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="sr-only">Pausing</legend>
        <label className="flex flex-col gap-1.5 text-base font-medium">
          Pausing
          <select name="pausePolicy" value={pausePolicy} onChange={(e) => setPausePolicy(e.target.value as typeof pausePolicy)} className={control()}>
            <option value="not_allowed">Not allowed</option>
            <option value="limited">Limited</option>
            <option value="unlimited">Any time</option>
          </select>
        </label>
        {pausePolicy === 'limited' && (
          <>
            <label className="flex flex-col gap-1.5 text-base font-medium">
              Number of pauses
              <input name="maxPauses" type="number" inputMode="numeric" min={1} max={10} defaultValue={exam.maxPauses ?? 2} aria-invalid={f.maxPauses ? true : undefined} className={control(f.maxPauses)} />
              <ErrorText error={f.maxPauses} />
            </label>
            <label className="flex flex-col gap-1.5 text-base font-medium">
              Total pause minutes
              <input name="pauseMinutesTotal" type="number" inputMode="numeric" min={1} max={60} defaultValue={exam.pauseMinutesTotal ?? 5} aria-invalid={f.pauseMinutesTotal ? true : undefined} className={control(f.pauseMinutesTotal)} />
              <ErrorText error={f.pauseMinutesTotal} />
            </label>
          </>
        )}
      </fieldset>

      <label className="flex flex-col gap-1.5 text-base font-medium" htmlFor={`${ids}-review`}>
        After the exam, children see
        <select id={`${ids}-review`} name="reviewMode" defaultValue={exam.reviewMode} className={control()}>
          <option value="score_only">Their score only</option>
          <option value="answers">Their score and the right answers</option>
          <option value="answers_and_explanations">Their score, the right answers and explanations</option>
        </select>
      </label>

      <div><Submit pendingText="Saving…">Save rules</Submit></div>
    </form>
  );
}

// ==================== Questions ====================

function QuestionText({ q }: { q: ExamQuestionRow }) {
  return (
    <span className="flex flex-1 flex-col gap-1">
      <span className="text-base">{q.stem}</span>
      <span className="flex flex-wrap gap-2 text-sm text-ink-soft">
        {q.difficulty && <span>{q.difficulty}</span>}
        {!q.visibleToStudents && <span className="font-medium text-wrong">Not published to students</span>}
      </span>
    </span>
  );
}

const smallButton = 'piece-press min-h-[44px] px-3 py-1 text-sm font-medium';

export function ExamQuestionPicker({ paperId, selected: initialSelected, available: initialAvailable, max }: {
  paperId: string; selected: ExamQuestionRow[]; available: ExamQuestionRow[]; max: number;
}) {
  const [state, formAction] = useFormState(saveExamQuestionsAction, initialFormState);
  const [selected, setSelected] = useState(initialSelected);
  const [available, setAvailable] = useState(initialAvailable);
  const [dirty, setDirty] = useState(false);
  const change = (next: ExamQuestionRow[], nextAvailable: ExamQuestionRow[]) => { setSelected(next); setAvailable(nextAvailable); setDirty(true); };
  // Only a successful save clears the warning; a failed save keeps the changes marked.
  useEffect(() => { if (state.status === 'success') setDirty(false); }, [state]);
  useUnsavedGuard(dirty);
  const move = (index: number, by: number) => {
    const next = [...selected];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    change(next, available);
  };

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <input type="hidden" name="paperId" value={paperId} />
      {selected.map((q) => <input key={q.id} type="hidden" name="questionId" value={q.id} />)}
      <FormAlert state={state} />
      {state.status === 'success' && !dirty && <Success message={state.message} />}

      <div>
        <h3 className="text-xl">In this exam ({selected.length})</h3>
        {selected.length === 0 ? (
          <p className="mt-2 text-base">No questions yet. Add them from the list below.</p>
        ) : (
          <ol className="mt-3 flex flex-col gap-3">
            {selected.map((q, i) => (
              <li key={q.id} className="flex flex-col gap-3 rounded-field border-2 border-ink bg-white px-4 py-3 sm:flex-row sm:items-center">
                <span className="font-display text-lg font-semibold tabular-nums">{i + 1}.</span>
                <QuestionText q={q} />
                <span className="flex flex-wrap gap-2">
                  <button type="button" className={smallButton} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move question ${i + 1} up`}>Up</button>
                  <button type="button" className={smallButton} disabled={i === selected.length - 1} onClick={() => move(i, 1)} aria-label={`Move question ${i + 1} down`}>Down</button>
                  <button type="button" className={smallButton} onClick={() => change(selected.filter((s) => s.id !== q.id), [...available, q])} aria-label={`Remove question ${i + 1}`}>Remove</button>
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
        <Submit primary pendingText="Saving…">Save questions</Submit>
        {dirty && <p className="text-base font-medium">You have changes that are not saved yet.</p>}
      </div>

      <div className="border-t-2 border-dashed border-ink pt-4">
        <h3 className="text-xl">Questions you can add ({available.length})</h3>
        <p className="mt-1 text-sm text-ink-soft">Same subject and grade as this exam. Questions not published to students block publishing the exam.</p>
        {available.length === 0 ? (
          <p className="mt-2 text-base">Every question for this subject and grade is already in the exam.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-3">
            {available.map((q) => (
              <li key={q.id} className="flex flex-col gap-3 rounded-field border-2 border-dashed border-ink px-4 py-3 sm:flex-row sm:items-center">
                <QuestionText q={q} />
                <button
                  type="button" className={smallButton} disabled={selected.length >= max}
                  aria-label={`Add to exam: ${q.stem.length > 80 ? `${q.stem.slice(0, 80)}…` : q.stem}`}
                  onClick={() => change([...selected, q], available.filter((a) => a.id !== q.id))}
                >
                  Add to exam
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </form>
  );
}

// ==================== Status ====================

const ACTION_LABEL: Record<ExamAction, string> = {
  publish: 'Publish to students',
  archive: 'Archive (hide from students)',
  return_to_draft: 'Move back to draft',
};

export function ExamStatusActions({ paperId, actions }: { paperId: string; actions: ExamAction[] }) {
  const [state, formAction] = useFormState(examStatusAction, initialFormState);
  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="paperId" value={paperId} />
      <FormAlert state={state} />
      <div className="flex flex-wrap gap-3">
        {actions.map((a) => <Submit key={a} name="action" value={a} pendingText="Working…">{ACTION_LABEL[a]}</Submit>)}
        <Submit name="action" value="copy" pendingText="Copying…">Make a copy</Submit>
      </div>
    </form>
  );
}
