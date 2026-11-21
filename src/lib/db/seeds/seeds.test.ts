// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { and, eq, sql } from 'drizzle-orm';
import { createTestDb, type TestDb } from '@/lib/test/db';
import {
  subjects,
  gradeLevels,
  locales,
  subjectGradeAvailability,
  questions,
  questionChoices,
  answerKeys,
  questionLearningContent,
  questionTranslations,
  questionTopics,
  topics,
} from '../schema';
import { seedReferenceData } from './reference';
import { seedSampleContent, SAMPLE_QUESTIONS } from './sample-content';

describe('sample question data (no database)', () => {
  it('has unique keys and an answer that is one of the choices', () => {
    const keys = SAMPLE_QUESTIONS.map((q) => q.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const q of SAMPLE_QUESTIONS) {
      if (q.type === 'single_choice') {
        const labels = q.choices.map(([label]) => label);
        expect(new Set(labels).size, q.key).toBe(labels.length);
        expect(labels, q.key).toContain(q.answer);
      } else {
        expect(q.acceptedAnswers.length, q.key).toBeGreaterThan(0);
      }
    }
  });

  it('covers Maths P1 to P6 and Science P2 to P6, five questions each', () => {
    const count = (subject: string, grade: string) =>
      SAMPLE_QUESTIONS.filter((q) => q.subject === subject && q.grade === grade).length;
    for (const grade of ['P1', 'P2', 'P3', 'P4', 'P5', 'P6']) expect(count('MA', grade), `MA ${grade}`).toBe(5);
    for (const grade of ['P2', 'P3', 'P4', 'P5', 'P6']) expect(count('SC', grade), `SC ${grade}`).toBe(5);
    expect(count('SC', 'P1')).toBe(0);
  });

  it('gives every question a hint, an explanation and at least two tutorial steps', () => {
    for (const q of SAMPLE_QUESTIONS) {
      expect(q.hint.length, q.key).toBeGreaterThan(10);
      expect(q.explanation.length, q.key).toBeGreaterThan(10);
      expect(q.steps.length, q.key).toBeGreaterThanOrEqual(2);
    }
  });

  it('uses no em dashes in student-facing text (Anti-Slop R-02)', () => {
    const text = JSON.stringify(SAMPLE_QUESTIONS);
    expect(text.includes('—')).toBe(false);
  });
});

describe('seeders against the migrated schema', () => {
  let testDb: TestDb;

  beforeAll(async () => {
    testDb = await createTestDb();
    await seedReferenceData(testDb.db);
  }, 60_000);

  afterAll(async () => {
    await testDb?.close();
  });

  it('seeds English as the enabled locale', async () => {
    const rows = await testDb.db.select().from(locales);
    expect(rows.find((l) => l.code === 'en')?.isEnabled).toBe(true);
    expect(rows.find((l) => l.code === 'id')?.isEnabled).toBe(false);
  });

  it('offers Science from P2 and Maths from P1', async () => {
    const rows = await testDb.db
      .select({ subject: subjects.code, grade: gradeLevels.code, available: subjectGradeAvailability.isAvailable })
      .from(subjectGradeAvailability)
      .innerJoin(subjects, eq(subjects.id, subjectGradeAvailability.subjectId))
      .innerJoin(gradeLevels, eq(gradeLevels.id, subjectGradeAvailability.gradeLevelId));
    const available = (s: string, g: string) => rows.find((r) => r.subject === s && r.grade === g)?.available;
    expect(available('MA', 'P1')).toBe(true);
    expect(available('SC', 'P1')).toBe(false);
    expect(available('SC', 'P2')).toBe(true);
    expect(rows).toHaveLength(12);
  });

  it('is idempotent: running reference and sample seeds twice adds nothing the second time', async () => {
    const first = await seedSampleContent(testDb.db);
    expect(first.inserted).toBe(SAMPLE_QUESTIONS.length);

    await seedReferenceData(testDb.db);
    const second = await seedSampleContent(testDb.db);
    expect(second.inserted).toBe(0);

    const [{ n }] = await testDb.db.select({ n: sql<number>`count(*)::int` }).from(questions);
    expect(n).toBe(SAMPLE_QUESTIONS.length);
  });

  it('stores every sample question as published sample content with full learning support', async () => {
    const rows = await testDb.db.select().from(questions);
    expect(rows.every((q) => q.isSample && q.publicationStatus === 'published' && q.sourcePaperId === null)).toBe(true);

    for (const q of rows) {
      const [stem] = await testDb.db.select().from(questionTranslations)
        .where(and(eq(questionTranslations.questionId, q.id), eq(questionTranslations.locale, 'en')));
      expect(stem?.reviewStatus).toBe('approved');

      const learning = await testDb.db.select().from(questionLearningContent)
        .where(eq(questionLearningContent.questionId, q.id));
      expect(learning.filter((l) => l.kind === 'hint').length).toBeGreaterThanOrEqual(1);
      expect(learning.filter((l) => l.kind === 'explanation').length).toBe(1);
      expect(learning.filter((l) => l.kind === 'tutorial_step').length).toBeGreaterThanOrEqual(2);
      expect(learning.every((l) => l.reviewStatus === 'approved')).toBe(true);

      const [key] = await testDb.db.select().from(answerKeys).where(eq(answerKeys.questionId, q.id));
      if (q.questionType === 'single_choice') {
        const choices = await testDb.db.select().from(questionChoices).where(eq(questionChoices.questionId, q.id));
        expect(choices.map((c) => c.label)).toEqual(expect.arrayContaining(key.correctChoiceLabels ?? ['missing']));
      } else {
        expect(key.acceptedAnswers?.length).toBeGreaterThan(0);
      }
    }
  });

  it('links each question to a topic of the same subject and grade', async () => {
    const rows = await testDb.db
      .select({
        questionSubject: questions.subjectId,
        questionGrade: questions.gradeLevelId,
        topicSubject: topics.subjectId,
        topicGrade: topics.gradeLevelId,
      })
      .from(questionTopics)
      .innerJoin(questions, eq(questions.id, questionTopics.questionId))
      .innerJoin(topics, eq(topics.id, questionTopics.topicId));
    expect(rows).toHaveLength(SAMPLE_QUESTIONS.length);
    for (const row of rows) {
      expect(row.topicSubject).toBe(row.questionSubject);
      expect(row.topicGrade).toBe(row.questionGrade);
    }
  });
});
