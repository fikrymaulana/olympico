/**
 * Import a Question Pack exported by jismo-paper-importer (T-701, ADR 0014).
 *
 * Run with:
 *   npm run content:import -- --pack /path/to/question-pack --dry-run
 *   npm run content:import -- --pack /path/to/question-pack
 * Options: --subject MA|SC when the paper name does not say the subject.
 *
 * The pack folder is only read. Start with --dry-run: it checks the pack and
 * shows what would be imported without changing anything.
 */

import { parseArgs } from 'node:util';
import { getDb } from '@/lib/db';
import { createFileStoreFromEnv } from '@/lib/storage/files';
import { PackError, readPack } from './pack';
import { importPack } from './import';

/* eslint-disable no-console -- command-line output */
async function main() {
  const { values } = parseArgs({ options: { pack: { type: 'string' }, subject: { type: 'string' }, 'dry-run': { type: 'boolean', default: false } } });
  if (!values.pack) {
    console.error('Usage: npm run content:import -- --pack <question-pack folder> [--dry-run] [--subject MA|SC]');
    process.exit(2);
  }
  const plan = await readPack(values.pack, { subject: values.subject });
  const report = await importPack(getDb(), createFileStoreFromEnv(), plan, { dryRun: values['dry-run'] });

  const verb = report.dryRun ? 'Would import' : 'Imported';
  console.log(`${report.dryRun ? 'DRY RUN: nothing was changed.\n' : ''}Pack ${report.packId}`);
  console.log(`Paper: ${report.paper.title} (${plan.paper.subjectCode} ${plan.paper.gradeCode}, ${plan.paper.season} ${plan.paper.year}) ${report.paper.status.replace('_', ' ')}`);
  console.log(`${verb} ${report.created} questions as drafts, ${report.images} images, ${report.withAnswer} with a pack answer. Skipped ${report.skipped} already imported.`);
  for (const warning of report.warnings) console.log(`Warning: ${warning}`);
  if (report.notes.length) {
    console.log('Notes per question:');
    for (const { question, note } of report.notes) console.log(`  ${question}: ${note}`);
  }
  console.log('Students see none of these until a rights grant is recorded for the paper and an admin publishes each question.');
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error instanceof PackError ? `Cannot import: ${error.message}` : `Import failed: ${error instanceof Error ? error.message : error}`);
    process.exit(1);
  });
