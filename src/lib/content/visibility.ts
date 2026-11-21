/**
 * The single rule for "may a student see this question" (ADR 0002,
 * docs/CONTENT_RIGHTS.md): it is published AND it is either the platform's own
 * content (no source paper) or its source paper has a current rights grant
 * for students. Used by practice and by question images.
 * Mock exams apply the same rule to whole papers (src/lib/exams/service.ts).
 */

import { and, eq, isNull, or, sql } from 'drizzle-orm';
import { contentRightsGrants, questions } from '@/lib/db/schema';

export const studentVisibleQuestion = () =>
  and(
    eq(questions.publicationStatus, 'published'),
    or(
      isNull(questions.sourcePaperId),
      sql`exists (select 1 from ${contentRightsGrants} g where g.source_paper_id = ${questions.sourcePaperId}
        and g.scope in ('enrolled_students', 'public') and g.revoked_at is null
        and (g.valid_from is null or g.valid_from <= current_date)
        and (g.valid_to is null or g.valid_to >= current_date))`,
    ),
  );
