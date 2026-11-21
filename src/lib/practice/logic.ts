/**
 * Pure practice logic: answer grading and question selection.
 * No database access, so it is unit-tested directly.
 */

export type Difficulty = 'easy' | 'medium' | 'hard';
export type QuestionType = 'single_choice' | 'multiple_select' | 'numeric' | 'short_text';

export type StudentResponse = { choiceLabels?: string[]; value?: string };
export type AnswerKeyData = { correctChoiceLabels: string[] | null; acceptedAnswers: string[] | null };

const normaliseText = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ');

function parseNumber(value: string): number | null {
  // Accept "26", " 26 ", "26.0", "1,000" (thousands separator), and "2,5" (decimal comma).
  let cleaned = value.trim().replace(/\s/g, '');
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(cleaned)) cleaned = cleaned.replace(/,/g, '');
  else cleaned = cleaned.replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  return Number(cleaned);
}

export function gradeResponse(type: QuestionType, key: AnswerKeyData, response: StudentResponse): boolean {
  switch (type) {
    case 'single_choice':
    case 'multiple_select': {
      const expected = [...(key.correctChoiceLabels ?? [])].sort();
      const given = [...new Set(response.choiceLabels ?? [])].sort();
      return expected.length > 0 && expected.length === given.length && expected.every((label, i) => label === given[i]);
    }
    case 'numeric': {
      const given = parseNumber(response.value ?? '');
      if (given === null) return false;
      return (key.acceptedAnswers ?? []).some((answer) => {
        const expected = parseNumber(answer);
        return expected !== null && Math.abs(expected - given) < 1e-9;
      });
    }
    case 'short_text': {
      const given = normaliseText(response.value ?? '');
      return given.length > 0 && (key.acceptedAnswers ?? []).some((answer) => normaliseText(answer) === given);
    }
  }
}

const LEVEL_INDEX: Record<Difficulty, number> = { easy: 0, medium: 1, hard: 2 };

/**
 * Choose up to `count` questions. Exact difficulty first; if there are not
 * enough, fill from the nearest levels (spec Reconciliation R2 #11). Within a
 * level the order is random. `random` is injectable for tests.
 */
export function selectQuestions<T extends { id: string; difficulty: Difficulty | null }>(
  candidates: T[],
  preferred: Difficulty,
  count: number,
  random: () => number = Math.random,
): T[] {
  const distance = (q: T) => (q.difficulty ? Math.abs(LEVEL_INDEX[q.difficulty] - LEVEL_INDEX[preferred]) : 1.5);
  return candidates
    .map((question) => ({ question, d: distance(question), r: random() }))
    .sort((a, b) => a.d - b.d || a.r - b.r)
    .slice(0, count)
    .map((entry) => entry.question);
}

/**
 * Next question in adaptive mode (docs/LEARNING_ALGORITHMS.md section 1):
 * nearest to the current level first; among equals prefer questions due for
 * review, then ones not seen recently, then random.
 */
export function selectAdaptiveNext<T extends { id: string; difficulty: Difficulty | null }>(
  pool: T[],
  level: Difficulty,
  options: { exclude: Set<string>; due: Set<string>; seenRecently: Set<string> },
  random: () => number = Math.random,
): T | null {
  const distance = (q: T) => (q.difficulty ? Math.abs(LEVEL_INDEX[q.difficulty] - LEVEL_INDEX[level]) : 1.5);
  const ranked = pool
    .filter((q) => !options.exclude.has(q.id))
    .map((q) => ({ q, d: distance(q), due: options.due.has(q.id) ? 0 : 1, seen: options.seenRecently.has(q.id) ? 1 : 0, r: random() }))
    .sort((a, b) => a.d - b.d || a.due - b.due || a.seen - b.seen || a.r - b.r);
  return ranked[0]?.q ?? null;
}
