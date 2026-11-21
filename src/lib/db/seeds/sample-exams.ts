/**
 * Sample custom mock exams (T-601), one per subject and grade, built from the
 * sample questions. Custom exams are normally created by admins (ADR 0010);
 * until admin screens exist (T-602) these are seeded. Titles say "Sample" and
 * they use only made-up questions (ADR 0001, 0002).
 *
 * Two rule sets so both behaviours can be tried:
 * - Mathematics: 10 minutes, up to 2 pauses totalling 5 minutes, review with explanations.
 * - Science: 8 minutes, no pausing, review shows answers only.
 */

import type { Database } from '../types';
import { examPapers, examQuestions, examSections, gradeLevels, subjects } from '../schema';
import { SAMPLE_QUESTIONS, sampleId } from './sample-content';

const RULES = {
  MA: { minutes: 10, pausePolicy: 'limited' as const, maxPauses: 2, maxPauseSecondsTotal: 300, reviewMode: 'answers_and_explanations' as const },
  SC: { minutes: 8, pausePolicy: 'not_allowed' as const, maxPauses: null, maxPauseSecondsTotal: null, reviewMode: 'answers' as const },
};

export async function seedSampleExams(db: Database): Promise<{ exams: number; inserted: number }> {
  const subjectRows = await db.select({ id: subjects.id, code: subjects.code, name: subjects.name }).from(subjects);
  const gradeRows = await db.select({ id: gradeLevels.id, code: gradeLevels.code }).from(gradeLevels);

  const groups = new Map<string, typeof SAMPLE_QUESTIONS>();
  for (const q of SAMPLE_QUESTIONS) {
    const key = `${q.subject}-${q.grade}`;
    groups.set(key, [...(groups.get(key) ?? []), q]);
  }

  let inserted = 0;
  for (const [key, list] of groups) {
    const [subjectCode, gradeCode] = key.split('-') as ['MA' | 'SC', string];
    const subject = subjectRows.find((s) => s.code === subjectCode)!;
    const grade = gradeRows.find((g) => g.code === gradeCode)!;
    const rules = RULES[subjectCode];
    const paperId = sampleId(`exam:${key}`);

    await db.transaction(async (tx) => {
      const created = await tx.insert(examPapers).values({
        id: paperId,
        title: `Sample mock exam: ${subject.name.en}, Primary ${gradeCode.slice(1)}`,
        description: 'Made-up questions for trying out mock exams during development.',
        subjectId: subject.id,
        gradeLevelId: grade.id,
        kind: 'custom',
        timerMode: 'countdown',
        totalDurationMinutes: rules.minutes,
        pausePolicy: rules.pausePolicy,
        maxPauses: rules.maxPauses,
        maxPauseSecondsTotal: rules.maxPauseSecondsTotal,
        reviewMode: rules.reviewMode,
        totalQuestions: list.length,
        totalPoints: list.length,
        status: 'published',
        publishedAt: new Date(),
      }).onConflictDoNothing().returning({ id: examPapers.id });
      if (created.length === 0) return; // already seeded

      const [section] = await tx.insert(examSections).values({
        paperId, title: 'Questions', sectionType: 'mixed', questionCount: list.length, totalPoints: list.length, sortOrder: 1,
      }).returning({ id: examSections.id });
      await tx.insert(examQuestions).values(list.map((q, index) => ({
        sectionId: section.id, questionId: sampleId(`question:${q.key}`), sortOrder: index + 1, points: 1,
      })));
      inserted += 1;
    });
  }
  return { exams: groups.size, inserted };
}
