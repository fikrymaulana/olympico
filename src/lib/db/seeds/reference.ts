/**
 * Reference data: locales, subjects, grade levels, which subject is offered at
 * which grade, and the free plan. Safe to re-run (ON CONFLICT DO NOTHING).
 */

import type { Database } from '../types';
import {
  locales,
  subjects,
  gradeLevels,
  subjectGradeAvailability,
  plans,
  planFeatures,
} from '../schema';

export const GRADE_LEVELS = [
  { code: 'P1', name: { en: 'Primary 1', id: 'SD Kelas 1' }, level: 1, ageRange: '6-7 years' },
  { code: 'P2', name: { en: 'Primary 2', id: 'SD Kelas 2' }, level: 2, ageRange: '7-8 years' },
  { code: 'P3', name: { en: 'Primary 3', id: 'SD Kelas 3' }, level: 3, ageRange: '8-9 years' },
  { code: 'P4', name: { en: 'Primary 4', id: 'SD Kelas 4' }, level: 4, ageRange: '9-10 years' },
  { code: 'P5', name: { en: 'Primary 5', id: 'SD Kelas 5' }, level: 5, ageRange: '10-11 years' },
  { code: 'P6', name: { en: 'Primary 6', id: 'SD Kelas 6' }, level: 6, ageRange: '11-12 years' },
] as const;

export type SubjectCode = 'MA' | 'SC';
export type GradeCode = (typeof GRADE_LEVELS)[number]['code'];

// ADR 0005: Mathematics P1 to P6, Science P2 to P6.
export const SUBJECT_AVAILABILITY: Record<SubjectCode, readonly GradeCode[]> = {
  MA: ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'],
  SC: ['P2', 'P3', 'P4', 'P5', 'P6'],
};

export async function seedReferenceData(db: Database): Promise<void> {
  await db
    .insert(locales)
    .values([
      { code: 'en', name: 'English', nativeName: 'English', isEnabled: true, sortOrder: 1 },
      // Present for translated reference names; not offered in the UI yet.
      { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia', isEnabled: false, sortOrder: 2 },
    ])
    .onConflictDoNothing();

  await db
    .insert(subjects)
    .values([
      { code: 'MA', name: { en: 'Mathematics', id: 'Matematika' }, color: '#1767B8', sortOrder: 1 },
      { code: 'SC', name: { en: 'Science', id: 'IPA' }, color: '#7A3E9D', sortOrder: 2 },
    ])
    .onConflictDoNothing();

  await db
    .insert(gradeLevels)
    .values(GRADE_LEVELS.map((grade) => ({ ...grade, sortOrder: grade.level })))
    .onConflictDoNothing();

  const subjectRows = await db.select({ id: subjects.id, code: subjects.code }).from(subjects);
  const gradeRows = await db.select({ id: gradeLevels.id, code: gradeLevels.code }).from(gradeLevels);
  const availability = subjectRows.flatMap((subject) =>
    gradeRows.map((grade) => ({
      subjectId: subject.id,
      gradeLevelId: grade.id,
      isAvailable: SUBJECT_AVAILABILITY[subject.code].includes(grade.code),
    })),
  );
  await db.insert(subjectGradeAvailability).values(availability).onConflictDoNothing();

  await db.insert(plans).values({ code: 'free', name: 'Free' }).onConflictDoNothing();
  // Placeholder: no limit until the owner decides real plan limits.
  await db
    .insert(planFeatures)
    .values({ planCode: 'free', featureKey: 'max_children', limitValue: null })
    .onConflictDoNothing();
}
