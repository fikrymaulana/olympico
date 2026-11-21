/**
 * Question images (T-702): which pictures a question has, and who may load one.
 *
 * Images are never public files. Each is served by /api/question-images/[id],
 * which asks canViewQuestionImage on every request:
 * - admins may see any question image (they review drafts);
 * - students only images of questions they may see (studentVisibleQuestion);
 * - parents and signed-out visitors may not (they never see question content).
 * Original PDFs are never stored or served (CONTENT_RIGHTS.md rule 1).
 */

import { and, asc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '@/lib/db/types';
import { questionAssets, questions } from '@/lib/db/schema';
import type { SessionUser } from '@/lib/auth/service';
import { studentVisibleQuestion } from './visibility';

export type QuestionImage = { id: string; url: string; width: number | null; height: number | null; alt: string };

export const questionImageUrl = (assetId: string) => `/api/question-images/${assetId}`;

/** Images per question, in their display order. Alt text falls back to a plain description. */
export async function loadQuestionImages(db: Database, questionIds: string[]): Promise<Map<string, QuestionImage[]>> {
  const map = new Map<string, QuestionImage[]>();
  if (questionIds.length === 0) return map;
  const rows = await db.select().from(questionAssets)
    .where(inArray(questionAssets.questionId, questionIds))
    .orderBy(asc(questionAssets.questionId), asc(questionAssets.sortOrder));
  for (const row of rows) {
    const list = map.get(row.questionId) ?? [];
    list.push({
      id: row.id,
      url: questionImageUrl(row.id),
      width: row.width,
      height: row.height,
      // Imported figures have no description yet; say what it is rather than leave it empty.
      alt: row.altText?.en?.trim() || `Picture ${list.length + 1} for this question`,
    });
    map.set(row.questionId, list);
  }
  return map;
}

export type ImageFile = { storageKey: string; mimeType: string };

/** The file to send, or null when this user may not see the image (or it does not exist). */
export async function canViewQuestionImage(db: Database, user: SessionUser | null, assetId: string): Promise<ImageFile | null> {
  if (!user || !z.string().uuid().safeParse(assetId).success) return null;
  if (user.role !== 'admin' && user.role !== 'student') return null;
  const conditions = [eq(questionAssets.id, assetId)];
  if (user.role === 'student') conditions.push(studentVisibleQuestion()!);
  const [row] = await db
    .select({ storageKey: questionAssets.storageKey, mimeType: questionAssets.mimeType })
    .from(questionAssets)
    .innerJoin(questions, eq(questions.id, questionAssets.questionId))
    .where(and(...conditions));
  if (!row) return null;
  return { storageKey: row.storageKey, mimeType: row.mimeType ?? 'application/octet-stream' };
}
