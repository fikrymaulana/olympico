'use client';

import { useId, useRef, useState } from 'react';

// Made-up sample question for the preview page (ADR 0001: dummy data only;
// ADR 0002: no JISMO paper content is shown).
const QUESTION = {
  text: 'These numbers follow the same rule: 3, 7, 11, 15 … What is the 10th number?',
  choices: [
    { key: 'A', value: '31' },
    { key: 'B', value: '38' },
    { key: 'C', value: '39' },
    { key: 'D', value: '43' },
  ],
  answer: 'C',
  correctFeedback: 'Nice! You add 4 each time, so the 10th number is 39.',
  wrongFeedback: 'Not quite. Each number is 4 more than the one before. Try another answer.',
};

type Attempt = { key: string; correct: boolean } | null;

function CheckIcon() {
  return (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none">
      <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CrossIcon() {
  return (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none">
      <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function SampleQuestion() {
  const [attempt, setAttempt] = useState<Attempt>(null);
  const questionId = useId();
  const firstChoiceRef = useRef<HTMLButtonElement>(null);
  const solved = attempt?.correct === true;

  return (
    <section aria-labelledby={`${questionId}-title`} className="relative pt-9">
      <span className="subject-tab absolute left-4 top-0 bg-maths">Maths · sample</span>
      <div className="piece p-5 sm:p-6">
        <h2 id={`${questionId}-title`} className="sr-only">
          Try a sample question
        </h2>
        <p id={`${questionId}-text`} className="text-lg leading-relaxed sm:text-xl">
          {QUESTION.text}
        </p>

        <div
          role="group"
          aria-labelledby={`${questionId}-text`}
          className="mt-5 grid grid-cols-2 gap-3 sm:gap-4"
        >
          {QUESTION.choices.map((choice, index) => {
            const picked = attempt?.key === choice.key;
            const isRight = picked && attempt?.correct;
            const isWrong = picked && attempt && !attempt.correct;
            return (
              <button
                key={choice.key}
                ref={index === 0 ? firstChoiceRef : undefined}
                type="button"
                disabled={solved && !picked}
                aria-pressed={picked}
                onClick={() => setAttempt({ key: choice.key, correct: choice.key === QUESTION.answer })}
                className={[
                  'piece-press flex min-h-[52px] items-center justify-between px-4 py-3 text-left text-lg',
                  isRight ? 'animate-pop bg-correct-tint text-correct' : '',
                  isWrong ? 'animate-shake bg-wrong-tint text-wrong' : '',
                ].join(' ')}
              >
                <span>
                  <span className="font-display">{choice.key}</span>{' '}
                  <span className="ml-2 tabular-nums">{choice.value}</span>
                </span>
                {isRight && <CheckIcon />}
                {isWrong && <CrossIcon />}
              </button>
            );
          })}
        </div>

        <p
          aria-live="polite"
          className={[
            'mt-4 min-h-[3.5rem] text-base leading-snug',
            attempt === null ? 'text-ink-soft' : attempt.correct ? 'text-correct' : 'text-wrong',
          ].join(' ')}
        >
          {attempt === null
            ? 'Pick an answer to see how feedback works.'
            : attempt.correct
              ? QUESTION.correctFeedback
              : QUESTION.wrongFeedback}
        </p>

        {solved && (
          <button
            type="button"
            onClick={() => {
              setAttempt(null);
              // The reset button disappears; keep keyboard users in the question.
              requestAnimationFrame(() => firstChoiceRef.current?.focus());
            }}
            className="piece-press mt-1 min-h-[44px] px-4 py-2 text-base font-medium"
          >
            Try it again
          </button>
        )}
      </div>
    </section>
  );
}
