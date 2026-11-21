'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { useFormState } from 'react-dom';
import { FormAlert, SubmitButton, initialFormState } from '@/components/auth/form-parts';
import { startPracticeAction } from '@/app/student/practice/actions';
import type { PracticeOptions } from '@/lib/practice/service';

type Option = { value: string; label: string; detail?: string };

function ChoiceGroup({
  legend, name, options, value, onChange, error, columns = 2,
}: {
  legend: string; name: string; options: Option[]; value: string; onChange: (value: string) => void; error?: string; columns?: 2 | 3 | 4;
}) {
  const grid = { 2: 'grid-cols-1 sm:grid-cols-2', 3: 'grid-cols-1 sm:grid-cols-3', 4: 'grid-cols-2 sm:grid-cols-4' }[columns];
  return (
    <fieldset aria-invalid={error ? true : undefined}>
      <legend className="text-lg font-medium">{legend}</legend>
      <div className={`mt-3 grid gap-3 ${grid}`}>
        {options.map((option) => (
          <label
            key={option.value}
            className="piece-press flex min-h-[52px] cursor-pointer flex-col justify-center px-4 py-2.5 has-[:checked]:bg-sun has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-[3px] has-[:focus-visible]:outline-ink"
          >
            <input type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} className="sr-only" />
            <span className="flex items-center gap-2 text-base font-medium">
              <span aria-hidden="true" className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 border-ink">
                {value === option.value && <span className="h-2 w-2 rounded-full bg-ink" />}
              </span>
              {option.label}
            </span>
            {option.detail && <span className="pl-6 text-sm text-ink-soft">{option.detail}</span>}
          </label>
        ))}
      </div>
      {error && <p className="mt-2 text-sm text-wrong">{error}</p>}
    </fieldset>
  );
}

function Section({ children }: { children: ReactNode }) {
  return <div className="border-t-2 border-dashed border-ink pt-5 first:border-0 first:pt-0">{children}</div>;
}

export function PracticeSetupForm({ options, initialSubject, initialMode }: { options: PracticeOptions; initialSubject?: string; initialMode?: string }) {
  const [state, formAction] = useFormState(startPracticeAction, initialFormState);
  const firstSubject = options.subjects.find((s) => s.code === initialSubject)?.code ?? options.subjects[0]?.code ?? '';
  // Only modes offered below; anything else in the link falls back to a whole subject.
  const [mode, setMode] = useState(initialMode === 'weak' || initialMode === 'topic' ? initialMode : 'subject');
  const [subject, setSubject] = useState<string>(firstSubject);
  const [topicId, setTopicId] = useState('');
  const [length, setLength] = useState('5');
  const [difficulty, setDifficulty] = useState('medium');
  const [feedback, setFeedback] = useState('immediate');
  const [hints, setHints] = useState(true);

  const subjectInfo = options.subjects.find((s) => s.code === subject);
  const available = useMemo(() => {
    if (mode === 'weak') return Number.POSITIVE_INFINITY; // the server knows how many are due
    if (mode === 'random') return options.subjects.reduce((sum, s) => sum + s.questionCount, 0);
    if (mode === 'topic') return subjectInfo?.topics.find((t) => t.id === topicId)?.questionCount ?? 0;
    return subjectInfo?.questionCount ?? 0;
  }, [mode, options.subjects, subjectInfo, topicId]);

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <FormAlert state={state} />
      <input type="hidden" name="hints" value={hints ? 'on' : 'off'} />

      <Section>
        <ChoiceGroup
          legend="What do you want to practise?"
          name="mode"
          value={mode}
          onChange={(value) => { setMode(value); setTopicId(''); if (value === 'random' && difficulty === 'adaptive') setDifficulty('medium'); }}
          error={state.fields?.mode}
          columns={3}
          options={[
            { value: 'subject', label: 'A whole subject' },
            { value: 'topic', label: 'One topic' },
            ...(options.subjects.length > 1 ? [{ value: 'random', label: 'A random mix', detail: 'From all your subjects' }] : []),
            { value: 'weak', label: 'Questions I got wrong', detail: 'And ones due for review' },
          ]}
        />
      </Section>

      {mode !== 'random' && (
        <Section>
          <ChoiceGroup
            legend="Subject"
            name="subjectCode"
            value={subject}
            onChange={(value) => { setSubject(value); setTopicId(''); }}
            error={state.fields?.subjectCode}
            options={options.subjects.map((s) => ({ value: s.code, label: s.name }))}
          />
        </Section>
      )}

      {mode === 'topic' && subjectInfo && (
        <Section>
          <ChoiceGroup
            legend="Topic"
            name="topicId"
            value={topicId}
            onChange={setTopicId}
            error={state.fields?.topicId}
            options={subjectInfo.topics.map((t) => ({ value: t.id, label: t.name, detail: `${t.questionCount} question${t.questionCount === 1 ? '' : 's'}` }))}
          />
        </Section>
      )}

      <Section>
        <ChoiceGroup legend="How many questions?" name="length" value={length} onChange={setLength} error={state.fields?.length} columns={4}
          options={['5', '10', '20', '30'].map((n) => ({ value: n, label: n }))} />
        {available < Number(length) && available > 0 && (
          <p className="mt-3 rounded-field border-2 border-dashed border-ink px-4 py-2 text-base">
            Only {available} question{available === 1 ? ' is' : 's are'} ready for this choice so far, so your practice will be shorter.
          </p>
        )}
      </Section>

      {mode === 'weak' ? (
        <input type="hidden" name="difficulty" value="medium" />
      ) : (
        <Section>
          <ChoiceGroup legend="How hard?" name="difficulty" value={difficulty} onChange={setDifficulty} error={state.fields?.difficulty}
            columns={mode === 'random' ? 3 : 4}
            options={[
              { value: 'easy', label: 'Easy' },
              { value: 'medium', label: 'Medium' },
              { value: 'hard', label: 'Hard' },
              ...(mode === 'random' ? [] : [{ value: 'adaptive', label: 'Adapt to me', detail: 'Changes as you go' }]),
            ]} />
        </Section>
      )}

      <Section>
        <ChoiceGroup legend="When do you want to see the answers?" name="feedback" value={feedback} onChange={setFeedback} error={state.fields?.feedback}
          options={[
            { value: 'immediate', label: 'After each question' },
            { value: 'end_of_session', label: 'At the end', detail: 'Like a test' },
          ]} />
      </Section>

      <Section>
        <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-base font-medium">
          <input type="checkbox" checked={hints} onChange={(event) => setHints(event.target.checked)} className="h-6 w-6 accent-ink" />
          Let me use hints
        </label>
      </Section>

      <SubmitButton pendingText="Getting your questions ready…">Start practice</SubmitButton>
    </form>
  );
}
