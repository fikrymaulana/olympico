/**
 * Importing a Question Pack into PostgreSQL (T-701, ADR 0014).
 *
 * - Creates (or finds) the source paper and adds each question as a draft.
 * - Questions already imported from the same paper are skipped, never
 *   overwritten, so admin edits survive a re-import.
 * - Answers from the pack become state "imported", never "verified": an admin
 *   confirms each one in the editor (the importer's own rule: verified only
 *   from a trusted key or a human).
 * - Hints, explanations and steps are drafts; students never see drafts.
 * - Images are copied into olympico's private file store. Nothing is ever
 *   written to the importer or the pack folder.
 * - Students see nothing until a rights grant exists for the paper and an
 *   admin publishes the questions (ADR 0002).
 */

import { readFile, stat } from 'node:fs/promises';
import { and, eq } from 'drizzle-orm';
import type { Database } from '@/lib/db/types';
import {
  answerKeys, answerVerification, auditLogs, gradeLevels, questionAssets, questionChoices, questionLearningContent,
  questions, questionTranslations, sourcePapers, subjectGradeAvailability, subjects,
} from '@/lib/db/schema';
import type { FileStore } from '@/lib/storage/files';
import { PackError, type PackPlan, type PlannedQuestion } from './pack';

export type ImportReport = {
  packId: string;
  dryRun: boolean;
  paper: { title: string; status: 'created' | 'existing' | 'would_create' };
  created: number;
  skipped: number;
  images: number;
  withAnswer: number;
  notes: { question: string; note: string }[];
  warnings: string[];
};

const LOCALE = 'en';
const safe = (value: string) => value.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
const mimeFor = (name: string) => (/\.png$/i.test(name) ? 'image/png' : /\.webp$/i.test(name) ? 'image/webp' : 'image/jpeg');

async function findSubjectAndGrade(db: Database, plan: PackPlan) {
  const [pair] = await db
    .select({ subjectId: subjects.id, gradeLevelId: gradeLevels.id, available: subjectGradeAvailability.isAvailable })
    .from(subjects)
    .innerJoin(gradeLevels, eq(gradeLevels.code, plan.paper.gradeCode as 'P1'))
    .leftJoin(subjectGradeAvailability, and(eq(subjectGradeAvailability.subjectId, subjects.id), eq(subjectGradeAvailability.gradeLevelId, gradeLevels.id)))
    .where(eq(subjects.code, plan.paper.subjectCode));
  if (!pair) throw new PackError('Reference data is missing. Run npm run db:seed first.');
  if (!pair.available) throw new PackError(`${plan.paper.subjectCode} is not offered at ${plan.paper.gradeCode} (ADR 0005).`);
  return pair;
}

/** The paper this pack belongs to: matched by importer id, or by its edition if an admin recorded it by hand. */
async function findPaper(db: Database, plan: PackPlan, subjectId: string, gradeLevelId: string) {
  const byImporterId = await db.query.sourcePapers.findFirst({ where: eq(sourcePapers.importerPaperId, plan.paper.importerPaperId) });
  if (byImporterId) return byImporterId;
  const byEdition = await db.query.sourcePapers.findFirst({
    where: and(
      eq(sourcePapers.subjectId, subjectId), eq(sourcePapers.gradeLevelId, gradeLevelId), eq(sourcePapers.year, plan.paper.year),
      eq(sourcePapers.season, plan.paper.season), eq(sourcePapers.editionLocale, LOCALE), eq(sourcePapers.isPracticePaper, plan.paper.isPracticePaper),
    ),
  });
  if (byEdition?.importerPaperId) {
    throw new PackError(`A different imported paper (${byEdition.importerPaperId}) already uses this subject, grade, year and season.`);
  }
  return byEdition ?? null;
}

async function insertQuestion(db: Database, store: FileStore, plan: PackPlan, paperId: string, subjectId: string, gradeLevelId: string, q: PlannedQuestion) {
  // Copy images first (outside the database). Re-copying the same file is harmless.
  const stored: { key: string; size: number; width?: number; height?: number; name: string }[] = [];
  for (const asset of q.assets) {
    const data = await readFile(asset.sourcePath);
    const key = `question-assets/${safe(plan.paper.importerPaperId)}/${safe(asset.fileName)}`;
    await store.put(key, data);
    stored.push({ key, size: (await stat(asset.sourcePath)).size, width: asset.width, height: asset.height, name: asset.fileName });
  }

  await db.transaction(async (tx) => {
    const t = tx as unknown as Database;
    const [question] = await t.insert(questions).values({
      subjectId, gradeLevelId, sourcePaperId: paperId,
      sourceSectionNumber: q.sectionNumber, sourceQuestionNumber: q.questionNumber, importerQuestionId: q.importerQuestionId,
      questionType: q.type, difficulty: null, publicationStatus: 'draft', isSample: false,
    }).returning({ id: questions.id });

    await t.insert(questionTranslations).values({ questionId: question.id, locale: LOCALE, stemMd: q.stem, origin: 'imported', reviewStatus: 'draft' });

    const assetIds: string[] = [];
    for (const [index, file] of stored.entries()) {
      const [row] = await t.insert(questionAssets).values({
        questionId: question.id, assetType: 'image', storageKey: file.key, mimeType: mimeFor(file.name), fileSizeBytes: file.size,
        width: file.width ?? null, height: file.height ?? null, position: 'after_stem', sortOrder: index,
      }).returning({ id: questionAssets.id });
      assetIds.push(row.id);
    }

    if (q.choices.length) {
      await t.insert(questionChoices).values(q.choices.map((c, index) => ({
        questionId: question.id, label: c.label, text: c.text === null ? null : { [LOCALE]: c.text }, sortOrder: index,
      })));
    }

    if (q.answer) {
      await t.insert(answerKeys).values({ questionId: question.id, correctChoiceLabels: q.answer.correctChoiceLabels, acceptedAnswers: q.answer.acceptedAnswers });
    }
    await t.insert(answerVerification).values({
      questionId: question.id,
      state: q.answer ? 'imported' : 'unknown',
      provenanceSource: q.answer ? 'imported_external_key' : null,
      provenanceReference: q.answer ? `${plan.packId} (pack status: ${q.answer.packStatus})` : null,
    });

    const origin = q.aiAssisted ? 'ai_assisted' as const : 'imported' as const;
    const learning = [
      ...(q.hint ? [{ kind: 'hint' as const, position: 1, bodyMd: q.hint }] : []),
      ...(q.explanation ? [{ kind: 'explanation' as const, position: 1, bodyMd: q.explanation }] : []),
      ...q.steps.map((bodyMd, i) => ({ kind: 'tutorial_step' as const, position: i + 1, bodyMd })),
    ];
    if (learning.length) {
      await t.insert(questionLearningContent).values(learning.map((l) => ({ ...l, questionId: question.id, locale: LOCALE, origin, reviewStatus: 'draft' as const })));
    }
  });
}

export async function importPack(db: Database, store: FileStore, plan: PackPlan, options: { dryRun?: boolean } = {}): Promise<ImportReport> {
  const dryRun = Boolean(options.dryRun);
  const { subjectId, gradeLevelId } = await findSubjectAndGrade(db, plan);
  let paper = await findPaper(db, plan, subjectId, gradeLevelId);

  const report: ImportReport = {
    packId: plan.packId, dryRun,
    paper: { title: paper?.title ?? plan.paper.title, status: paper ? 'existing' : dryRun ? 'would_create' : 'created' },
    created: 0, skipped: 0, images: 0, withAnswer: 0,
    notes: plan.questions.flatMap((q) => q.notes.map((note) => ({ question: q.importerQuestionId, note }))),
    warnings: [...plan.warnings],
  };

  if (!paper && !dryRun) {
    [paper] = await db.insert(sourcePapers).values({
      subjectId, gradeLevelId, year: plan.paper.year, season: plan.paper.season, editionLocale: LOCALE,
      isPracticePaper: plan.paper.isPracticePaper, title: plan.paper.title, importerPaperId: plan.paper.importerPaperId,
    }).returning();
  } else if (paper && !paper.importerPaperId && !dryRun) {
    await db.update(sourcePapers).set({ importerPaperId: plan.paper.importerPaperId, updatedAt: new Date() }).where(eq(sourcePapers.id, paper.id));
  }

  for (const q of plan.questions) {
    const existing = paper
      ? await db.query.questions.findFirst({ where: and(eq(questions.sourcePaperId, paper.id), eq(questions.importerQuestionId, q.importerQuestionId)) })
      : null;
    if (existing) { report.skipped += 1; continue; }
    report.created += 1;
    report.images += q.assets.length;
    if (q.answer) report.withAnswer += 1;
    if (!dryRun) await insertQuestion(db, store, plan, paper!.id, subjectId, gradeLevelId, q);
  }

  if (!dryRun) {
    await db.insert(auditLogs).values({
      actorType: 'system', action: 'content.import', resourceType: 'source_paper', resourceId: paper!.id,
      newValue: { packId: plan.packId, created: report.created, skipped: report.skipped, images: report.images, withAnswer: report.withAnswer },
      metadata: { via: 'command line' },
    });
  }
  return report;
}
