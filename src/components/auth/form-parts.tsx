'use client';

import { useId, useState, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';

export type FormState = {
  status: 'idle' | 'error' | 'success';
  message?: string;
  fields?: Partial<Record<string, string>>;
  values?: Partial<Record<string, string>>;
};

export const initialFormState: FormState = { status: 'idle' };

function ErrorIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" className="mt-0.5 shrink-0">
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="2.5" />
      <path d="M12 7v6M12 16.5v.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

type FieldProps = {
  label: string;
  name: string;
  type?: 'text' | 'email' | 'password';
  autoComplete?: string;
  hint?: string;
  error?: string;
  defaultValue?: string;
  required?: boolean;
};

export function Field({ label, name, type = 'text', autoComplete, hint, error, defaultValue, required = true }: FieldProps) {
  const id = useId();
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === 'password';
  const describedBy = [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-base font-medium">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={isPassword && revealed ? 'text' : type}
          autoComplete={autoComplete}
          defaultValue={defaultValue}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={[
            'w-full min-h-[48px] rounded-field border-2 bg-white px-3 text-base text-ink',
            isPassword ? 'pr-20' : '',
            error ? 'border-wrong' : 'border-ink',
          ].join(' ')}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setRevealed((value) => !value)}
            aria-pressed={revealed}
            aria-label={revealed ? 'Hide password' : 'Show password'}
            className="absolute right-1 top-1/2 min-h-[44px] -translate-y-1/2 rounded-btn px-2.5 text-sm font-medium underline decoration-2 underline-offset-2 hover:bg-paper"
          >
            {revealed ? 'Hide' : 'Show'}
          </button>
        )}
      </div>
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-ink-soft">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="flex gap-1.5 text-sm text-wrong">
          <ErrorIcon />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

export function SubmitButton({ children, pendingText }: { children: ReactNode; pendingText: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-disabled={pending}
      className="piece-press min-h-[52px] w-full bg-tangerine px-5 py-3 text-lg font-medium text-ink"
    >
      {pending ? pendingText : children}
    </button>
  );
}

export function FormAlert({ state }: { state: FormState }) {
  if (state.status !== 'error' || !state.message) return null;
  return (
    <div role="alert" className="flex gap-2 rounded-field border-2 border-wrong bg-wrong-tint px-4 py-3 text-base text-wrong">
      <ErrorIcon />
      <p>{state.message}</p>
    </div>
  );
}
