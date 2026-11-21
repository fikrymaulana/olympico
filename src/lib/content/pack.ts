/**
 * Reading a Question Pack exported by jismo-paper-importer (T-701, ADR 0014).
 *
 * Read-only: files are only read, never written or moved. The pack folder
 * holds manifest.json (with checksums), pack.json, and images/.
 *
 * This module is pure apart from reading files: it validates the pack and
 * turns it into a plan of what to import. src/lib/content/import.ts writes it.
 */

import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';

const choiceSchema = z.object({ key: z.string().min(1).max(4), text: z.string().default('') });

const tutorialSchema = z.object({ enabled: z.boolean().default(false), steps: z.array(z.string()).default([]) }).partial().default({});

const questionSchema = z.object({
  id: z.string().min(1).max(100),
  section_id: z.string().min(1),
  source_question_number: z.number().int().positive(),
  text: z.string().default(''),
  choices: z.array(choiceSchema).default([]),
  correct_answer: z.string().nullable().default(null),
  answer_status: z.string().default('unknown'),
  hint: z.string().default(''),
  explanation: z.string().default(''),
  tutorial: tutorialSchema,
  provider: z.string().default(''),
  model: z.string().default(''),
  visual_assets: z.array(z.string()).default([]),
  has_visual_answer_choices: z.boolean().default(false),
});

const assetSchema = z.object({
  id: z.string(),
  question_id: z.string(),
  image_path: z.string(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
});

const packSchema = z.object({
  schema_version: z.string(),
  pack_id: z.string().min(1),
  paper: z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    level: z.string(),
    season: z.string(),
    year: z.number().int(),
    source_filename: z.string().optional(),
  }),
  questions: z.array(questionSchema).min(1),
  visual_assets: z.array(assetSchema).default([]),
});

const manifestSchema = z.object({
  schema_version: z.string(),
  pack_id: z.string(),
  checksums: z.record(z.string()),
});

export const SUPPORTED_SCHEMA = '1.0';

export type PlannedChoice = { label: string; text: string | null };
export type PlannedAsset = { sourcePath: string; fileName: string; width?: number; height?: number };
export type PlannedQuestion = {
  importerQuestionId: string;
  sectionNumber: number;
  questionNumber: number;
  type: 'single_choice' | 'short_text';
  stem: string;
  choices: PlannedChoice[];
  /** Only when the pack has an answer; it is never trusted as verified. */
  answer: { correctChoiceLabels: string[] | null; acceptedAnswers: string[] | null; packStatus: string } | null;
  hint: string;
  explanation: string;
  steps: string[];
  aiAssisted: boolean;
  assets: PlannedAsset[];
  notes: string[];
};
export type PackPlan = {
  packId: string;
  paper: { importerPaperId: string; title: string; subjectCode: 'MA' | 'SC'; gradeCode: string; year: number; season: 'spring' | 'autumn'; isPracticePaper: boolean };
  questions: PlannedQuestion[];
  warnings: string[];
};

export class PackError extends Error {}

/**
 * PDF text often contains typographic ligatures (U+FB00 to U+FB06, for example
 * the single character "ﬁ" for "fi"). They break search and look odd, so they
 * are spelled out. Only these characters change: a general NFKC clean-up would
 * also turn "cm²" into "cm2" and "½" into "1⁄2".
 */
const LIGATURES: Record<string, string> = { '\uFB00': 'ff', '\uFB01': 'fi', '\uFB02': 'fl', '\uFB03': 'ffi', '\uFB04': 'ffl', '\uFB05': 'st', '\uFB06': 'st' };
export const cleanText = (value: string) => value.replace(/[\uFB00-\uFB06]/g, (c) => LIGATURES[c] ?? c).trim();

const sha256 = (data: Buffer) => `sha256:${createHash('sha256').update(data).digest('hex')}`;

/** "section-02" -> 2 */
function sectionNumber(sectionId: string): number {
  const match = /(\d+)\s*$/.exec(sectionId);
  if (!match) throw new PackError(`Cannot read a section number from "${sectionId}".`);
  return Number(match[1]);
}

export function subjectFromPaper(paper: { id: string; name: string }, override?: string): 'MA' | 'SC' {
  if (override === 'MA' || override === 'SC') return override;
  const text = `${paper.id} ${paper.name}`.toLowerCase();
  const maths = /\bmath|\bmaths|mathematics|\bma\d/.test(text);
  const science = /science|\bsc\d/.test(text);
  if (maths && !science) return 'MA';
  if (science && !maths) return 'SC';
  throw new PackError(`Cannot tell the subject of "${paper.name}". Pass --subject MA or --subject SC.`);
}

export function gradeFromLevel(level: string): string {
  const match = /(?:primary|p)\s*([1-6])\b/i.exec(level);
  if (!match) throw new PackError(`Cannot read a grade from "${level}" (expected "Primary 1" to "Primary 6").`);
  return `P${match[1]}`;
}

function seasonFrom(value: string): 'spring' | 'autumn' {
  const s = value.toLowerCase();
  if (s.startsWith('spring')) return 'spring';
  if (s.startsWith('autumn') || s.startsWith('fall')) return 'autumn';
  throw new PackError(`Unknown season "${value}" (expected Spring or Autumn).`);
}

/** Keeps a path inside the pack folder; refuses "../" tricks. */
function insidePack(packDir: string, relative: string): string {
  const full = path.resolve(packDir, relative);
  const root = path.resolve(packDir) + path.sep;
  if (!full.startsWith(root)) throw new PackError(`File path leaves the pack folder: ${relative}`);
  return full;
}

export async function readPack(packDir: string, options: { subject?: string } = {}): Promise<PackPlan> {
  const readJson = async (name: string) => {
    try {
      return { raw: await readFile(insidePack(packDir, name)), name };
    } catch {
      throw new PackError(`Missing ${name} in ${packDir}.`);
    }
  };
  const manifestFile = await readJson('manifest.json');
  const manifest = manifestSchema.safeParse(JSON.parse(manifestFile.raw.toString('utf8')));
  if (!manifest.success) throw new PackError('manifest.json is not a Question Pack manifest.');
  if (manifest.data.schema_version !== SUPPORTED_SCHEMA) {
    throw new PackError(`Pack schema ${manifest.data.schema_version} is not supported (expected ${SUPPORTED_SCHEMA}).`);
  }

  // pack.json is what gets imported: it must be listed and match, so a half-copied or edited pack is refused.
  // Other listed files are not read by the import; the importer rewrites some of them after export
  // (for example questions.json after AI enrichment), so a mismatch there is only a warning.
  const warnings: string[] = [];
  if (!manifest.data.checksums['pack.json']) throw new PackError('manifest.json has no checksum for pack.json.');
  for (const [name, expected] of Object.entries(manifest.data.checksums)) {
    const file = await readJson(name);
    if (sha256(file.raw) === expected) continue;
    if (name === 'pack.json') throw new PackError('pack.json does not match its checksum in manifest.json. Export the pack again.');
    warnings.push(`${name} was changed after the pack was exported; it is not used by the import.`);
  }

  const packFile = await readJson('pack.json');
  const parsed = packSchema.safeParse(JSON.parse(packFile.raw.toString('utf8')));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new PackError(`pack.json is not valid: ${issue.path.join('.')}: ${issue.message}`);
  }
  const pack = parsed.data;
  if (pack.pack_id !== manifest.data.pack_id) throw new PackError('pack.json and manifest.json belong to different packs.');

  const ids = new Set<string>();
  const positions = new Set<string>();
  const assetsByQuestion = new Map<string, z.infer<typeof assetSchema>>();
  for (const asset of pack.visual_assets) assetsByQuestion.set(asset.image_path, asset);

  const questions: PlannedQuestion[] = [];
  for (const q of pack.questions) {
    if (ids.has(q.id)) throw new PackError(`Question id ${q.id} appears twice.`);
    ids.add(q.id);
    const sectionNo = sectionNumber(q.section_id);
    const position = `${sectionNo}-${q.source_question_number}`;
    if (positions.has(position)) throw new PackError(`Two questions are number ${q.source_question_number} in section ${sectionNo}.`);
    positions.add(position);

    const notes: string[] = [];
    const type = q.choices.length >= 2 ? 'single_choice' as const : 'short_text' as const;
    if (q.choices.length === 1) notes.push('Only one choice was found; imported as a typed answer.');
    if (type === 'short_text') notes.push('No answer choices; imported as a typed answer.');
    const stem = cleanText(q.text);
    if (!stem) notes.push('No question text was extracted; it needs typing in from the image.');

    const choices = type === 'single_choice'
      ? q.choices.map((c) => ({ label: c.key.trim().toUpperCase(), text: cleanText(c.text) || null }))
      : [];
    if (choices.some((c) => c.text === null)) notes.push('Some choices are pictures; their text is empty.');

    // An answer from the pack is imported only as a starting point (state "imported", not "verified").
    let answer: PlannedQuestion['answer'] = null;
    const given = q.correct_answer?.trim();
    if (given) {
      if (type === 'single_choice') {
        const label = given.toUpperCase();
        if (choices.some((c) => c.label === label)) answer = { correctChoiceLabels: [label], acceptedAnswers: null, packStatus: q.answer_status };
        else notes.push(`Pack answer "${given}" is not one of the choices; ignored.`);
      } else {
        answer = { correctChoiceLabels: null, acceptedAnswers: [given], packStatus: q.answer_status };
      }
    }

    const assets: PlannedAsset[] = [];
    for (const relative of q.visual_assets) {
      // pack.json lists images relative to images/ ("visual-assets/x.png"); older exports include the prefix.
      let sourcePath: string | null = null;
      for (const candidate of relative.startsWith('images/') ? [relative] : [`images/${relative}`, relative]) {
        const full = insidePack(packDir, candidate);
        try {
          if ((await stat(full)).isFile()) { sourcePath = full; break; }
        } catch { /* try the next form */ }
      }
      if (!sourcePath) throw new PackError(`Image ${relative} for ${q.id} is missing from the pack.`);
      if (!/\.(png|jpe?g|webp)$/i.test(relative)) throw new PackError(`Image ${relative} is not a PNG, JPEG or WebP file.`);
      const meta = assetsByQuestion.get(relative.replace(/^images\//, ''));
      assets.push({ sourcePath, fileName: path.basename(relative), width: meta?.width, height: meta?.height });
    }
    if (q.has_visual_answer_choices && assets.length === 0) notes.push('Answer choices are pictures but no image was exported.');

    questions.push({
      importerQuestionId: q.id,
      sectionNumber: sectionNo,
      questionNumber: q.source_question_number,
      type,
      stem: stem || '(Question text not extracted. See the image.)',
      choices,
      answer,
      hint: cleanText(q.hint),
      explanation: cleanText(q.explanation),
      steps: (q.tutorial.steps ?? []).map(cleanText).filter(Boolean),
      aiAssisted: Boolean(q.provider || q.model),
      assets,
      notes,
    });
  }

  const known = questions.filter((q) => q.answer).length;
  if (known < questions.length) warnings.push(`${questions.length - known} of ${questions.length} questions have no answer in the pack; admins must enter them before publishing.`);

  return {
    packId: pack.pack_id,
    paper: {
      importerPaperId: pack.paper.id,
      title: pack.paper.name,
      subjectCode: subjectFromPaper(pack.paper, options.subject),
      gradeCode: gradeFromLevel(pack.paper.level),
      year: pack.paper.year,
      season: seasonFrom(pack.paper.season),
      isPracticePaper: /practice/i.test(`${pack.paper.name} ${pack.paper.source_filename ?? ''}`),
    },
    questions,
    warnings,
  };
}
