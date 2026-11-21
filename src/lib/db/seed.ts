/**
 * Seed script: reference data, plus sample content outside production.
 *
 * Run with: npm run db:seed
 * Skip sample content with: SEED_SAMPLES=false npm run db:seed
 * Sample content is never seeded when NODE_ENV=production (ADR 0001).
 */

import { getDb } from './index';
import { seedReferenceData } from './seeds/reference';
import { seedSampleContent } from './seeds/sample-content';
import { seedSampleExams } from './seeds/sample-exams';

async function main() {
  console.log('Seeding reference data...');
  const db = getDb();
  await seedReferenceData(db);

  const isProduction = process.env.NODE_ENV === 'production';
  const samplesEnabled = process.env.SEED_SAMPLES !== 'false';
  if (!isProduction && samplesEnabled) {
    console.log('Seeding sample content (made-up questions, is_sample = true)...');
    const result = await seedSampleContent(db);
    console.log(`Sample content: ${result.questions} questions, ${result.topics} topics.`);
    const exams = await seedSampleExams(db);
    console.log(`Sample mock exams: ${exams.exams} (${exams.inserted} new).`);
  } else {
    console.log('Skipping sample content.');
  }

  console.log('Seed completed.');
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  });
