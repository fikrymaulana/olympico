'use client';

import { useEffect, useId, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { flagExamAction, pauseExamAction, resumeExamAction, saveExamAnswerAction, submitExamAction } from '@/app/student/exams/actions';
import type { ExamState } from '@/lib/exams/service';
import { QuestionImages } from '@/components/content/question-images';

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function ExamRunner({ state }: { state: ExamState }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState(() => new Map(state.questions.map((q) => [q.attemptId, { label: q.answerLabel, text: q.answerText ?? '' }])));
  const [flags, setFlags] = useState(() => new Map(state.questions.map((q) => [q.attemptId, q.flagged])));
  const [message, setMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const stemId = useId();

  // Server-owned clock: count down locally from the server's figure, re-sync on every refresh.
  const [remaining, setRemaining] = useState(state.remainingSeconds);
  const deadlineRef = useRef<number | null>(null);
  useEffect(() => {
    setRemaining(state.remainingSeconds);
    deadlineRef.current = state.remainingSeconds !== null && !state.paused ? Date.now() + state.remainingSeconds * 1000 : null;
  }, [state.remainingSeconds, state.paused]);
  useEffect(() => {
    if (deadlineRef.current === null) return;
    const tick = setInterval(() => {
      const left = Math.max(0, Math.round((deadlineRef.current! - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) {
        clearInterval(tick);
        router.refresh(); // the server closes the exam and the page moves to the review
      }
    }, 1000);
    const sync = setInterval(() => router.refresh(), 30_000);
    return () => { clearInterval(tick); clearInterval(sync); };
  }, [state.remainingSeconds, state.paused, router]);

  const current = state.questions[index];
  const unanswered = state.questions.filter((q) => {
    const a = answers.get(q.attemptId);
    return !a?.label && !a?.text.trim();
  }).length;

  function save(answer: { label: string | null; text: string }) {
    setAnswers((prev) => new Map(prev).set(current.attemptId, answer));
    startTransition(async () => {
      const result = await saveExamAnswerAction(state.sessionId, current.attemptId, answer.label ? { choiceLabel: answer.label } : { value: answer.text });
      if (!result.ok) {
        setMessage(result.code === 'CLOSED' ? 'Time is up. Your answers so far have been saved.' : 'That answer was not saved. Please try again.');
        if (result.code === 'CLOSED' || result.code === 'PAUSED') router.refresh();
      } else setMessage(null);
    });
  }

  function toggleFlag() {
    const next = !flags.get(current.attemptId);
    setFlags((prev) => new Map(prev).set(current.attemptId, next));
    void flagExamAction(state.sessionId, current.attemptId, next);
  }

  function pause() {
    startTransition(async () => {
      const result = await pauseExamAction(state.sessionId);
      if (!result.ok) setMessage(result.code === 'NO_PAUSES_LEFT' ? 'You have used all your pauses.' : 'Pausing is not possible right now.');
      router.refresh();
    });
  }

  function resume() {
    startTransition(async () => {
      await resumeExamAction(state.sessionId);
      router.refresh();
    });
  }

  const lowTime = remaining !== null && remaining <= 60;

  return (
    <div className="flex flex-col gap-5">
      <div className="sticky top-0 z-10 -mx-4 flex flex-wrap items-center justify-between gap-3 border-b-2 border-ink bg-paper px-4 py-3 sm:-mx-8 sm:px-8">
        {state.timed && remaining !== null ? (
          <p className={`font-display text-2xl tabular-nums ${lowTime ? 'text-wrong' : ''}`} aria-live="off">
            <span className="sr-only">Time left: </span>{formatTime(remaining)}
            {lowTime && <span className="ml-2 font-sans text-base">Less than a minute left</span>}
          </p>
        ) : <p className="text-base">No time limit</p>}
        {state.pausePolicy !== 'not_allowed' && state.timed && !state.paused && (
          <button type="button" onClick={pause} disabled={pending} className="piece-press min-h-[44px] px-4 text-base font-medium">
            Pause{state.pausesLeft !== null ? ` (${state.pausesLeft} left)` : ''}
          </button>
        )}
      </div>

      {message && <p role="alert" className="rounded-field border-2 border-wrong bg-wrong-tint px-4 py-3 text-base text-wrong">{message}</p>}

      {state.paused ? (
        <div className="piece flex flex-col items-start gap-4 p-6">
          <h2 className="text-2xl">Paused</h2>
          <p className="text-lg">The questions are hidden while the exam is paused, and the clock has stopped.</p>
          {state.pauseSecondsLeft !== null && (
            <p className="text-base text-ink-soft">
              Pause time left: {formatTime(state.pauseSecondsLeft)}. After that the exam carries on by itself.
            </p>
          )}
          <button type="button" onClick={resume} disabled={pending} className="piece-press min-h-[52px] bg-tangerine px-5 text-lg font-medium text-ink">
            Carry on with the exam
          </button>
        </div>
      ) : current ? (
        <>
          <nav aria-label="Questions" className="flex flex-wrap gap-2">
            {state.questions.map((q, i) => {
              const a = answers.get(q.attemptId);
              const done = Boolean(a?.label || a?.text.trim());
              return (
                <button
                  key={q.attemptId}
                  type="button"
                  onClick={() => { setIndex(i); setConfirming(false); }}
                  aria-current={i === index ? 'step' : undefined}
                  aria-label={`Question ${q.order}${done ? ', answered' : ', not answered'}${flags.get(q.attemptId) ? ', flagged' : ''}`}
                  className={`piece-press flex h-11 w-11 items-center justify-center text-base font-medium tabular-nums ${i === index ? 'bg-sun' : done ? 'bg-correct-tint' : ''}`}
                >
                  {q.order}{flags.get(q.attemptId) ? <span aria-hidden="true" className="ml-0.5 text-xs">⚑</span> : null}
                </button>
              );
            })}
          </nav>

          <section aria-labelledby={stemId} className="piece p-5 sm:p-6">
            <p className="text-sm text-ink-soft">Question {current.order} of {state.questions.length}</p>
            <p id={stemId} className="mt-1 text-xl leading-relaxed">{current.stem}</p>
            <QuestionImages images={current.images} className="mt-4" />
            {current.type === 'numeric' || current.type === 'short_text' ? (
              <div className="mt-5 flex flex-col gap-1.5">
                <label htmlFor={`${stemId}-answer`} className="text-base font-medium">Your answer</label>
                <input
                  id={`${stemId}-answer`}
                  inputMode={current.type === 'numeric' ? 'decimal' : 'text'}
                  autoComplete="off"
                  value={answers.get(current.attemptId)?.text ?? ''}
                  onChange={(event) => setAnswers((prev) => new Map(prev).set(current.attemptId, { label: null, text: event.target.value }))}
                  onBlur={(event) => save({ label: null, text: event.target.value })}
                  className="min-h-[52px] w-full max-w-xs rounded-field border-2 border-ink bg-white px-3 text-xl tabular-nums"
                />
                <p className="text-sm text-ink-soft">Saved when you leave the box.</p>
              </div>
            ) : (
              <div role="radiogroup" aria-labelledby={stemId} className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {current.choices.map((choice) => {
                  const selected = answers.get(current.attemptId)?.label === choice.label;
                  return (
                    <button
                      key={choice.label}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => save({ label: choice.label, text: '' })}
                      className={`piece-press flex min-h-[56px] items-center px-4 py-3 text-left text-lg ${selected ? 'bg-sun' : ''}`}
                    >
                      <span className="font-display">{choice.label}</span>{' '}<span className="ml-2 tabular-nums">{choice.text}</span>
                    </button>
                  );
                })}
              </div>
            )}
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="button" onClick={toggleFlag} aria-pressed={Boolean(flags.get(current.attemptId))} className="piece-press min-h-[44px] px-4 text-base font-medium">
                {flags.get(current.attemptId) ? 'Remove flag' : 'Flag to check later'}
              </button>
              {index > 0 && <button type="button" onClick={() => setIndex(index - 1)} className="piece-press min-h-[44px] px-4 text-base font-medium">Previous</button>}
              {index < state.questions.length - 1 && <button type="button" onClick={() => setIndex(index + 1)} className="piece-press min-h-[44px] px-4 text-base font-medium">Next</button>}
            </div>
          </section>

          <div className="flex flex-col items-start gap-3">
            {!confirming ? (
              <button type="button" onClick={() => setConfirming(true)} className="piece-press min-h-[52px] bg-tangerine px-5 text-lg font-medium text-ink">
                Finish the exam
              </button>
            ) : (
              <div role="alertdialog" aria-labelledby={`${stemId}-confirm`} className="piece flex flex-col gap-3 p-5">
                <p id={`${stemId}-confirm`} className="text-lg">
                  {unanswered > 0
                    ? `You have ${unanswered} question${unanswered === 1 ? '' : 's'} not answered. Finish anyway?`
                    : 'Finish the exam and see your results?'}
                </p>
                <div className="flex flex-wrap gap-3">
                  <button type="button" disabled={pending} onClick={() => startTransition(() => submitExamAction(state.sessionId))}
                    className="piece-press min-h-[52px] bg-tangerine px-5 text-lg font-medium text-ink">
                    {pending ? 'Finishing…' : 'Yes, finish'}
                  </button>
                  <button type="button" onClick={() => setConfirming(false)} className="piece-press min-h-[52px] px-5 text-lg font-medium">Keep going</button>
                </div>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
