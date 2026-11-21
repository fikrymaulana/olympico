'use client';

import { useEffect, useId, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { answerAction, hintAction, tutorialStepAction } from '@/app/student/practice/actions';
import type { PracticeView } from '@/lib/practice/service';
import { QuestionImages } from '@/components/content/question-images';

type Current = NonNullable<PracticeView['current']>;
type Feedback = { isCorrect: boolean; yourAnswer: string; correctAnswer: string; explanation: string | null; steps: string[]; levelChange: null | 'up' | 'down' };

function Icon({ kind }: { kind: 'check' | 'cross' }) {
  return (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" className="shrink-0">
      {kind === 'check'
        ? <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        : <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />}
    </svg>
  );
}

export function QuestionRunner({ view, current }: { view: PracticeView; current: Current }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<string | null>(null);
  const [value, setValue] = useState('');
  const [hint, setHint] = useState<string | null>(current.hintShown);
  const [message, setMessage] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [saved, setSaved] = useState(false);
  const [finished, setFinished] = useState(false);
  const [stepsShown, setStepsShown] = useState(0);
  const stemId = useId();
  const resultRef = useRef<HTMLDivElement>(null);
  const answered = Boolean(feedback) || saved;

  // Move focus to the result so keyboard and screen-reader users hear it.
  useEffect(() => {
    if (answered) resultRef.current?.focus();
  }, [answered]);

  const isNumeric = current.type === 'numeric' || current.type === 'short_text';
  const hasAnswer = isNumeric ? value.trim().length > 0 : selected !== null;

  function check() {
    if (!hasAnswer) {
      setMessage(isNumeric ? 'Type your answer first.' : 'Pick an answer first.');
      return;
    }
    setMessage(null);
    startTransition(async () => {
      const result = await answerAction(view.sessionId, current.itemId, isNumeric ? { value } : { choiceLabels: [selected!] });
      if (!result.ok) {
        setMessage(result.code === 'ALREADY_ANSWERED' ? 'You already answered this one.' : 'Something went wrong. Please try again.');
        return;
      }
      setFinished(result.finished);
      if (result.feedback) setFeedback(result.feedback);
      else setSaved(true);
    });
  }

  function showHint() {
    startTransition(async () => {
      const result = await hintAction(view.sessionId, current.itemId);
      if ('hint' in result) setHint(result.hint);
      else setMessage(result.error);
    });
  }

  function nextStep() {
    const step = stepsShown + 1;
    setStepsShown(step);
    void tutorialStepAction(view.sessionId, current.itemId, step);
  }

  function goOn() {
    startTransition(() => {
      if (finished) router.push(`/student/practice/${view.sessionId}/summary`);
      else router.refresh();
    });
  }

  const choiceState = (label: string) => {
    if (!feedback) return selected === label ? 'selected' : 'idle';
    if (feedback.isCorrect && selected === label) return 'right';
    if (!feedback.isCorrect && selected === label) return 'wrong';
    return 'idle';
  };

  return (
    <section aria-labelledby={stemId} className="relative">
      <div className="piece p-5 sm:p-6">
        <p id={stemId} className="text-xl leading-relaxed">{current.stem}</p>
        <QuestionImages images={current.images} className="mt-4" />

        {isNumeric ? (
          <div className="mt-5 flex flex-col gap-1.5">
            <label htmlFor={`${stemId}-answer`} className="text-base font-medium">Your answer</label>
            <input
              id={`${stemId}-answer`}
              inputMode={current.type === 'numeric' ? 'decimal' : 'text'}
              autoComplete="off"
              value={value}
              disabled={answered}
              onChange={(event) => setValue(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Enter' && !answered) { event.preventDefault(); check(); } }}
              className="min-h-[52px] w-full max-w-xs rounded-field border-2 border-ink bg-white px-3 text-xl tabular-nums disabled:border-dashed"
            />
          </div>
        ) : (
          <div role="group" aria-labelledby={stemId} className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {current.choices.map((choice) => {
              const stateName = choiceState(choice.label);
              return (
                <button
                  key={choice.label}
                  type="button"
                  disabled={answered}
                  aria-pressed={selected === choice.label}
                  onClick={() => setSelected(choice.label)}
                  className={[
                    'piece-press flex min-h-[56px] items-center justify-between gap-3 px-4 py-3 text-left text-lg',
                    stateName === 'selected' ? 'bg-sun' : '',
                    stateName === 'right' ? 'animate-pop bg-correct-tint text-correct disabled:border-solid' : '',
                    stateName === 'wrong' ? 'animate-shake bg-wrong-tint text-wrong disabled:border-solid' : '',
                  ].join(' ')}
                >
                  <span><span className="font-display">{choice.label}</span>{' '}<span className="ml-2 tabular-nums">{choice.text}</span></span>
                  {stateName === 'right' && <Icon kind="check" />}
                  {stateName === 'wrong' && <Icon kind="cross" />}
                </button>
              );
            })}
          </div>
        )}

        {hint && !answered && (
          <p className="mt-4 rounded-field border-2 border-dashed border-ink bg-paper px-4 py-3 text-base">
            <span className="font-medium">Hint: </span>{hint}
          </p>
        )}

        {message && <p role="alert" className="mt-4 text-base text-wrong">{message}</p>}

        {!answered && (
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" onClick={check} disabled={pending} aria-disabled={pending}
              className="piece-press min-h-[52px] bg-tangerine px-5 text-lg font-medium text-ink">
              {pending ? 'Checking…' : view.feedbackMode === 'immediate' ? 'Check my answer' : 'Save my answer'}
            </button>
            {current.hintAvailable && !hint && (
              <button type="button" onClick={showHint} disabled={pending} className="piece-press min-h-[52px] px-5 text-lg font-medium">
                Show a hint
              </button>
            )}
          </div>
        )}

        {answered && (
          <div ref={resultRef} tabIndex={-1} aria-live="polite" className="mt-5 flex flex-col gap-4 outline-none">
            {feedback ? (
              <>
                <p className={`flex items-center gap-2 text-xl font-medium ${feedback.isCorrect ? 'text-correct' : 'text-wrong'}`}>
                  <Icon kind={feedback.isCorrect ? 'check' : 'cross'} />
                  {feedback.isCorrect ? 'Nice, that’s right!' : 'Not quite.'}
                </p>
                {!feedback.isCorrect && (
                  <p className="text-base">You answered {feedback.yourAnswer}. The answer is <span className="font-medium">{feedback.correctAnswer}</span>.</p>
                )}
                {feedback.explanation && <p className="text-lg leading-relaxed">{feedback.explanation}</p>}
                {feedback.levelChange && (
                  <p className="rounded-field border-2 border-ink bg-sun px-4 py-2 text-base font-medium">
                    {feedback.levelChange === 'up' ? 'Three in a row! The next questions will be a bit harder.' : 'The next questions will be a bit easier. Keep going!'}
                  </p>
                )}
                {feedback.steps.length > 0 && (
                  <div className="rounded-field border-2 border-ink px-4 py-3">
                    <p className="font-medium">Step by step</p>
                    {stepsShown > 0 && (
                      <ol className="mt-2 list-decimal space-y-1 pl-6 text-base">
                        {feedback.steps.slice(0, stepsShown).map((step) => <li key={step}>{step}</li>)}
                      </ol>
                    )}
                    {stepsShown < feedback.steps.length && (
                      <button type="button" onClick={nextStep} className="piece-press mt-3 min-h-[44px] px-4 text-base font-medium">
                        {stepsShown === 0 ? 'Show the first step' : 'Show the next step'}
                      </button>
                    )}
                  </div>
                )}
              </>
            ) : (
              <p className="text-lg">Answer saved. You will see how you did at the end.</p>
            )}
            <button type="button" onClick={goOn} disabled={pending} aria-disabled={pending}
              className="piece-press min-h-[52px] self-start bg-tangerine px-5 text-lg font-medium text-ink">
              {pending ? 'Loading…' : finished ? 'See my results' : 'Next question'}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
