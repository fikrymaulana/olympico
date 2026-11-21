/**
 * Database Seed Script
 *
 * Seeds reference data only: locales, subjects, grade levels, which subject is
 * offered at which grade, and the free plan. Safe to re-run: existing rows are
 * left untouched (ON CONFLICT DO NOTHING).
 *
 * Topics and sample questions are not seeded here yet (T-109).
 *
 * Run with: npm run db:seed
 */

import { db } from './index';
import {
  locales,
  subjects,
  gradeLevels,
  subjectGradeAvailability,
  plans,
  planFeatures,
} from './schema';

const GRADE_LEVELS = [
  { code: 'P1', name: { en: 'Primary 1', id: 'SD Kelas 1' }, level: 1, ageRange: '6-7 years' },
  { code: 'P2', name: { en: 'Primary 2', id: 'SD Kelas 2' }, level: 2, ageRange: '7-8 years' },
  { code: 'P3', name: { en: 'Primary 3', id: 'SD Kelas 3' }, level: 3, ageRange: '8-9 years' },
  { code: 'P4', name: { en: 'Primary 4', id: 'SD Kelas 4' }, level: 4, ageRange: '9-10 years' },
  { code: 'P5', name: { en: 'Primary 5', id: 'SD Kelas 5' }, level: 5, ageRange: '10-11 years' },
  { code: 'P6', name: { en: 'Primary 6', id: 'SD Kelas 6' }, level: 6, ageRange: '11-12 years' },
] as const;

// ADR 0005: Mathematics P1 to P6, Science P2 to P6.
const AVAILABILITY: Record<'MA' | 'SC', readonly string[]> = {
  MA: ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'],
  SC: ['P2', 'P3', 'P4', 'P5', 'P6'],
};

async function seed() {
  console.log('Seeding locales...');
  await db
    .insert(locales)
    .values([
      { code: 'en', name: 'English', nativeName: 'English', isEnabled: true, sortOrder: 1 },
      // Present for translated reference names; not offered in the UI yet.
      { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia', isEnabled: false, sortOrder: 2 },
    ])
    .onConflictDoNothing();

  console.log('Seeding subjects...');
  await db
    .insert(subjects)
    .values([
      { code: 'MA', name: { en: 'Mathematics', id: 'Matematika' }, color: '#1767B8', sortOrder: 1 },
      { code: 'SC', name: { en: 'Science', id: 'IPA' }, color: '#7A3E9D', sortOrder: 2 },
    ])
    .onConflictDoNothing();

  console.log('Seeding grade levels...');
  await db
    .insert(gradeLevels)
    .values(GRADE_LEVELS.map((grade) => ({ ...grade, sortOrder: grade.level })))
    .onConflictDoNothing();

  console.log('Seeding subject availability...');
  const subjectRows = await db.select({ id: subjects.id, code: subjects.code }).from(subjects);
  const gradeRows = await db.select({ id: gradeLevels.id, code: gradeLevels.code }).from(gradeLevels);
  const availability = subjectRows.flatMap((subject) =>
    gradeRows.map((grade) => ({
      subjectId: subject.id,
      gradeLevelId: grade.id,
      isAvailable: AVAILABILITY[subject.code].includes(grade.code),
    })),
  );
  await db.insert(subjectGradeAvailability).values(availability).onConflictDoNothing();

  console.log('Seeding plans...');
  await db.insert(plans).values({ code: 'free', name: 'Free' }).onConflictDoNothing();
  // Placeholder limit until the owner decides real plan limits.
  await db
    .insert(planFeatures)
    .values({ planCode: 'free', featureKey: 'max_children', limitValue: null })
    .onConflictDoNothing();

  console.log('Seed completed.');
}

seed()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  });

export { seed };
