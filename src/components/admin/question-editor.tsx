'use client';

import { useEffect, useId, useState } from 'react';
import { useFormState, useFormStatus } from 'react-dom';
import { FormAlert, initialFormState } from '@/components/auth/form-parts';
import { saveQuestionAction } from '@/app/admin/actions';
import { useUnsavedGuard } from './use-unsaved-guard';
import { QuestionImages } from '@/components/content/question-images';
import type { QuestionImage } from '@/lib/content/images';

export type EditorQuestion = {
  id: string;
  type: 'single_choice' | 'multiple_select' | 'numeric' | 'short_text';
  stem: string;
  images: QuestionImage[];
  imageDescriptions: Record<string, string>;
  choices: { label: string; text: string }[];
  correctLabels: string[];
  acceptedAnswers: string[];
  difficulty: string | null;
  topicId: string | null;
  topicOptions: { id: string; name: string }[];
  hint: string;
  explanation: string;
  steps: string[];
};

const inputClass = (error?: string) =>
  `w-full rounded-field border-2 bg-white px-3 py-2 text-base text-ink ${error ? 'border-wrong' : 'border-ink'}`;

function FieldError({ id, error }: { id: string; error?: string }) {
  return error ? <p id={id} className="text-sm text-wrong">{error}</p> : null;
}

function TextArea({ label, name, defaultValue, rows = 3, hint, error, required = false }: {
  label: string; name: string; defaultValue: string; rows?: number; hint?: string; error?: string; required?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-base font-medium">{label}</label>
      <textarea
        id={id} name={name} defaultValue={defaultValue} rows={rows} required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined}
        className={inputClass(error)}
      />
      {hint && <p id={`${id}-hint`} className="text-sm text-ink-soft">{hint}</p>}
      <FieldError id={`${id}-error`} error={error} />
    </div>
  );
}

function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-disabled={pending} className="piece-press min-h-[52px] bg-tangerine px-6 py-3 text-lg font-medium">
      {pending ? 'Saving…' : 'Save changes'}
    </button>
  );
}

export function QuestionEditor({ question, published }: { question: EditorQuestion; published: boolean }) {
  const [state, formAction] = useFormState(saveQuestionAction, initialFormState);
  const [dirty, setDirty] = useState(false);
  useEffect(() => { if (state.status === 'success') setDirty(false); }, [state]);
  useUnsavedGuard(dirty);
  const fields = state.fields ?? {};
  const isChoice = question.type === 'single_choice' || question.type === 'multiple_select';
  const ids = useId();

  return (
    <form action={formAction} onChange={() => setDirty(true)} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="questionId" value={question.id} />
      <FormAlert state={state} />
      {state.status === 'success' && (
        <p role="status" className="rounded-field border-2 border-correct bg-correct-tint px-4 py-3 text-base text-correct">{state.message}</p>
      )}

      <TextArea label="Question" name="stem" defaultValue={question.stem} rows={3} error={fields.stem} required />
      {question.images.length > 0 && (
        <fieldset className="flex flex-col gap-4">
          <legend className="text-base font-medium">Pictures (shown under the question)</legend>
          {question.images.map((image, index) => (
            <div key={image.id} className="flex flex-col gap-2">
              <QuestionImages images={[image]} />
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                Description of picture {index + 1}, read aloud to children using a screen reader
                <input
                  name={`alt_${image.id}`} defaultValue={question.imageDescriptions[image.id] ?? ''} maxLength={300}
                  placeholder="For example: flowers numbered 101, 94, 87, 80, 73 in a row"
                  className={`${inputClass(fields.imageAlt)} min-h-[44px]`}
                />
              </label>
            </div>
          ))}
          <FieldError id={`${ids}-alt`} error={fields.imageAlt} />
        </fieldset>
      )}

      {isChoice ? (
        <fieldset className="flex flex-col gap-3" aria-describedby={fields.correctLabel ? `${ids}-correct` : undefined}>
          <legend className="text-base font-medium">Choices (select the correct one)</legend>
          {question.choices.map((choice) => {
            const error = fields[`choice_${choice.label}`];
            return (
              <div key={choice.label} className="flex flex-col gap-1">
                <div className="flex items-center gap-3">
                  <label className="flex min-h-[44px] min-w-[72px] items-center gap-2 text-base font-medium">
                    <input type="radio" name="correctLabel" value={choice.label} defaultChecked={question.correctLabels.includes(choice.label)} className="h-5 w-5 accent-ink" />
                    {choice.label}
                  </label>
                  <input
                    name={`choice_${choice.label}`} defaultValue={choice.text} aria-label={`Choice ${choice.label} text`}
                    placeholder={question.images.length > 0 ? 'Leave empty if this choice is drawn in the picture' : undefined}
                    aria-invalid={error ? true : undefined} className={`${inputClass(error)} min-h-[44px]`}
                  />
                </div>
                <FieldError id={`${ids}-choice-${choice.label}`} error={error} />
              </div>
            );
          })}
          <FieldError id={`${ids}-correct`} error={fields.correctLabel} />
        </fieldset>
      ) : (
        <TextArea
          label="Accepted answers" name="acceptedAnswers" defaultValue={question.acceptedAnswers.join(', ')} rows={1}
          hint="Separate answers with commas, for example: 12, twelve" error={fields.acceptedAnswers} required
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-base font-medium">
          Difficulty
          <select name="difficulty" defaultValue={question.difficulty ?? ''} className={`${inputClass()} min-h-[48px]`}>
            <option value="">Not set</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-base font-medium">
          Topic
          <select name="topicId" defaultValue={question.topicId ?? ''} aria-invalid={fields.topicId ? true : undefined} className={`${inputClass(fields.topicId)} min-h-[48px]`}>
            <option value="">Not set</option>
            {question.topicOptions.map((topic) => <option key={topic.id} value={topic.id}>{topic.name}</option>)}
          </select>
          <FieldError id={`${ids}-topic`} error={fields.topicId} />
        </label>
        <label className="flex flex-col gap-1.5 text-base font-medium sm:col-start-2">
          Or add a new topic
          <input name="newTopic" maxLength={80} aria-invalid={fields.newTopic ? true : undefined} className={`${inputClass(fields.newTopic)} min-h-[48px]`} />
          <span className="text-sm font-normal text-ink-soft">Used instead of the list. A topic with the same name is reused, not doubled.</span>
          <FieldError id={`${ids}-newtopic`} error={fields.newTopic} />
        </label>
      </div>

      <TextArea label="Hint" name="hint" defaultValue={question.hint} rows={2} hint="Shown when a child asks for help. Leave empty for no hint." error={fields.hint} />
      <TextArea label="Explanation" name="explanation" defaultValue={question.explanation} rows={3} hint="Shown after the child answers." error={fields.explanation} />
      <TextArea label="Tutorial steps" name="steps" defaultValue={question.steps.join('\n')} rows={4} hint="One step per line, in order. Up to 10 steps." error={fields.steps} />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
        <SaveButton />
        {published && <p className="text-sm text-ink-soft">Saving sends this question back to review and hides it from children until it is published again.</p>}
      </div>
    </form>
  );
}
