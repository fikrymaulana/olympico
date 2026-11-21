/**
 * Sample content (T-109, ADR 0001).
 *
 * Original questions written for development and demos. None is copied or
 * adapted from a JISMO paper (ADR 0002). Every question is marked
 * is_sample = true so it can be filtered out of reports and removed before
 * real content goes live. Topics created here are a working sample too, not
 * an approved curriculum.
 *
 * Idempotent: ids are deterministic (UUID v5), and a question that already
 * exists is left untouched.
 */

import { v5 as uuidv5 } from 'uuid';
import { inArray } from 'drizzle-orm';
import type { Database } from '../types';
import {
  subjects,
  gradeLevels,
  topics,
  questions,
  questionTranslations,
  questionChoices,
  answerKeys,
  answerVerification,
  questionLearningContent,
  questionTopics,
} from '../schema';
import { SUBJECT_AVAILABILITY, type GradeCode, type SubjectCode } from './reference';

// Fixed namespace so sample ids are stable across machines.
const SAMPLE_NAMESPACE = '6f1d3c3e-2b7a-4f0e-9a51-1c0de5a3b001';
const sampleId = (key: string) => uuidv5(`jismo-sample:${key}`, SAMPLE_NAMESPACE);

type Difficulty = 'easy' | 'medium' | 'hard';

export type SampleQuestion = {
  key: string;
  subject: SubjectCode;
  grade: GradeCode;
  topic: { code: string; name: string };
  difficulty: Difficulty;
  stem: string;
  hint: string;
  explanation: string;
  steps: string[];
} & (
  | { type: 'single_choice'; choices: [label: string, text: string][]; answer: string }
  | { type: 'numeric'; acceptedAnswers: string[] }
);

export const SAMPLE_QUESTIONS: SampleQuestion[] = [
  // ==================== Mathematics ====================
  {
    key: 'ma-p1-balloons', subject: 'MA', grade: 'P1', difficulty: 'easy',
    topic: { code: 'MA-P1-ADD', name: 'Adding small numbers' },
    type: 'single_choice',
    stem: 'Sam has 3 red balloons and 4 blue balloons. How many balloons does Sam have?',
    choices: [['A', '6'], ['B', '7'], ['C', '8'], ['D', '1']], answer: 'B',
    hint: 'Start with the red balloons, then keep counting the blue ones.',
    explanation: '3 + 4 = 7, so Sam has 7 balloons.',
    steps: ['Start at 3, the red balloons.', 'Count on 4 more for the blue ones: 4, 5, 6, 7.', 'You stop at 7, so Sam has 7 balloons.'],
  },
  {
    key: 'ma-p1-count-by-twos', subject: 'MA', grade: 'P1', difficulty: 'medium',
    topic: { code: 'MA-P1-PAT', name: 'Number patterns' },
    type: 'single_choice',
    stem: 'Which number comes next? 2, 4, 6, 8, …',
    choices: [['A', '9'], ['B', '10'], ['C', '12'], ['D', '16']], answer: 'B',
    hint: 'How much bigger is each number than the one before it?',
    explanation: 'The numbers go up by 2 each time. 8 + 2 = 10.',
    steps: ['Look at 2 and 4: 4 is 2 more than 2.', 'Check the rest: 6 is 2 more than 4, and 8 is 2 more than 6.', 'So the next number is 8 + 2 = 10.'],
  },
  {
    key: 'ma-p2-apple-bags', subject: 'MA', grade: 'P2', difficulty: 'easy',
    topic: { code: 'MA-P2-MUL', name: 'Equal groups' },
    type: 'single_choice',
    stem: 'There are 5 bags with 2 apples in each bag. How many apples are there?',
    choices: [['A', '7'], ['B', '10'], ['C', '12'], ['D', '25']], answer: 'B',
    hint: 'Count in twos, once for each bag.',
    explanation: '5 groups of 2 is 5 × 2 = 10 apples.',
    steps: ['Each bag has 2 apples.', 'Count in twos for 5 bags: 2, 4, 6, 8, 10.', 'There are 10 apples.'],
  },
  {
    key: 'ma-p2-stickers', subject: 'MA', grade: 'P2', difficulty: 'medium',
    topic: { code: 'MA-P2-SUB', name: 'Taking away' },
    type: 'single_choice',
    stem: 'Mia has 20 stickers. She gives 8 stickers to her friend. How many stickers does Mia have left?',
    choices: [['A', '12'], ['B', '28'], ['C', '10'], ['D', '2']], answer: 'A',
    hint: 'Giving stickers away means Mia has fewer. Take 8 away from 20.',
    explanation: '20 − 8 = 12, so Mia has 12 stickers left.',
    steps: ['Mia starts with 20 stickers.', 'Take away 10 first: 20 − 10 = 10. That is 2 too many taken away.', 'Add the 2 back: 10 + 2 = 12.'],
  },
  {
    key: 'ma-p3-tenth-term', subject: 'MA', grade: 'P3', difficulty: 'medium',
    topic: { code: 'MA-P3-PAT', name: 'Number sequences' },
    type: 'single_choice',
    stem: 'These numbers follow the same rule: 3, 7, 11, 15, … What is the 10th number?',
    choices: [['A', '31'], ['B', '38'], ['C', '39'], ['D', '43']], answer: 'C',
    hint: 'Find how much is added each time, then work out how many times it is added to reach the 10th number.',
    explanation: 'The rule is add 4. From the 1st to the 10th number, 4 is added 9 times: 3 + 9 × 4 = 39.',
    steps: ['Find the rule: 7 − 3 = 4, so add 4 each time.', 'To go from the 1st number to the 10th, you add 4 nine times.', '9 × 4 = 36, and 3 + 36 = 39.'],
  },
  {
    key: 'ma-p3-pizza-fraction', subject: 'MA', grade: 'P3', difficulty: 'easy',
    topic: { code: 'MA-P3-FRA', name: 'Fractions of a whole' },
    type: 'single_choice',
    stem: 'A pizza is cut into 8 equal slices. Ali eats 3 slices. What fraction of the pizza is left?',
    choices: [['A', '3/8'], ['B', '5/8'], ['C', '1/2'], ['D', '5/3']], answer: 'B',
    hint: 'How many slices are left? Compare that with the 8 slices in the whole pizza.',
    explanation: '8 − 3 = 5 slices are left out of 8, so 5/8 of the pizza is left.',
    steps: ['The whole pizza is 8 slices.', 'After Ali eats 3, there are 8 − 3 = 5 slices left.', '5 slices out of 8 is written 5/8.'],
  },
  {
    key: 'ma-p4-rectangle-perimeter', subject: 'MA', grade: 'P4', difficulty: 'medium',
    topic: { code: 'MA-P4-MEA', name: 'Perimeter' },
    type: 'numeric',
    stem: 'A rectangle is 9 cm long and 4 cm wide. What is its perimeter in centimetres?',
    acceptedAnswers: ['26'],
    hint: 'The perimeter is the distance all the way around. A rectangle has two long sides and two short sides.',
    explanation: '9 + 4 + 9 + 4 = 26, so the perimeter is 26 cm.',
    steps: ['Two long sides: 9 + 9 = 18 cm.', 'Two short sides: 4 + 4 = 8 cm.', 'Add them: 18 + 8 = 26 cm.'],
  },
  {
    key: 'ma-p4-largest-decimal', subject: 'MA', grade: 'P4', difficulty: 'hard',
    topic: { code: 'MA-P4-DEC', name: 'Comparing decimals' },
    type: 'single_choice',
    stem: 'Which number is the largest?',
    choices: [['A', '0.45'], ['B', '0.5'], ['C', '0.405'], ['D', '0.054']], answer: 'B',
    hint: 'Write every number with three digits after the point, then compare.',
    explanation: 'As thousandths: 0.450, 0.500, 0.405, 0.054. The largest is 0.500, which is 0.5.',
    steps: ['Add zeros so each has three decimal places: 0.450, 0.500, 0.405, 0.054.', 'Compare the tenths first: 5 tenths is more than 4 tenths or 0 tenths.', 'So 0.5 is the largest.'],
  },
  {
    key: 'ma-p5-sale-price', subject: 'MA', grade: 'P5', difficulty: 'medium',
    topic: { code: 'MA-P5-PCT', name: 'Percentages' },
    type: 'single_choice',
    stem: 'A shirt costs Rp 80,000. It is on sale for 25% off. What is the sale price?',
    choices: [['A', 'Rp 20,000'], ['B', 'Rp 55,000'], ['C', 'Rp 60,000'], ['D', 'Rp 75,000']], answer: 'C',
    hint: '25% is the same as one quarter. Find the discount first.',
    explanation: '25% of Rp 80,000 is Rp 20,000. Rp 80,000 − Rp 20,000 = Rp 60,000.',
    steps: ['25% = 1/4.', 'One quarter of Rp 80,000 is Rp 20,000. That is the discount.', 'Sale price: Rp 80,000 − Rp 20,000 = Rp 60,000.'],
  },
  {
    key: 'ma-p5-triangle-angle', subject: 'MA', grade: 'P5', difficulty: 'easy',
    topic: { code: 'MA-P5-GEO', name: 'Angles in a triangle' },
    type: 'single_choice',
    stem: 'Two angles of a triangle are 50° and 60°. What is the third angle?',
    choices: [['A', '60°'], ['B', '70°'], ['C', '80°'], ['D', '110°']], answer: 'B',
    hint: 'The three angles inside any triangle add up to 180°.',
    explanation: '180° − 50° − 60° = 70°.',
    steps: ['Angles in a triangle add up to 180°.', 'The two known angles add up to 50° + 60° = 110°.', 'The third angle is 180° − 110° = 70°.'],
  },
  {
    key: 'ma-p6-ratio-girls', subject: 'MA', grade: 'P6', difficulty: 'hard',
    topic: { code: 'MA-P6-RAT', name: 'Ratio' },
    type: 'single_choice',
    stem: 'The ratio of boys to girls in a class is 3 : 5. There are 24 children in the class. How many girls are there?',
    choices: [['A', '9'], ['B', '12'], ['C', '15'], ['D', '18']], answer: 'C',
    hint: 'The ratio 3 : 5 splits the class into 3 + 5 equal parts.',
    explanation: '3 + 5 = 8 parts. 24 ÷ 8 = 3 children per part. Girls: 5 × 3 = 15.',
    steps: ['Total parts: 3 + 5 = 8.', 'Each part is 24 ÷ 8 = 3 children.', 'Girls are 5 parts: 5 × 3 = 15.'],
  },
  {
    key: 'ma-p6-cube-volume', subject: 'MA', grade: 'P6', difficulty: 'easy',
    topic: { code: 'MA-P6-VOL', name: 'Volume' },
    type: 'single_choice',
    stem: 'A cube has edges that are 3 cm long. What is its volume?',
    choices: [['A', '9 cm³'], ['B', '18 cm³'], ['C', '27 cm³'], ['D', '54 cm³']], answer: 'C',
    hint: 'Volume of a cube = edge × edge × edge.',
    explanation: '3 × 3 × 3 = 27, so the volume is 27 cm³.',
    steps: ['A cube has the same length, width and height.', 'Multiply them: 3 × 3 = 9, then 9 × 3 = 27.', 'The volume is 27 cm³.'],
  },

  // ==================== Science ====================
  {
    key: 'sc-p2-living-thing', subject: 'SC', grade: 'P2', difficulty: 'easy',
    topic: { code: 'SC-P2-LIV', name: 'Living and non-living things' },
    type: 'single_choice',
    stem: 'Which of these is a living thing?',
    choices: [['A', 'A rock'], ['B', 'A tree'], ['C', 'A chair'], ['D', 'A cloud']], answer: 'B',
    hint: 'Living things grow, need food and water, and make new living things.',
    explanation: 'A tree grows, takes in water and makes seeds, so it is alive. Rocks, chairs and clouds do not do these things.',
    steps: ['Ask of each one: does it grow?', 'Does it need food or water to stay alive?', 'Only the tree does both, so the tree is the living thing.'],
  },
  {
    key: 'sc-p2-smell', subject: 'SC', grade: 'P2', difficulty: 'easy',
    topic: { code: 'SC-P2-SEN', name: 'Our senses' },
    type: 'single_choice',
    stem: 'Which part of the body do we use to smell?',
    choices: [['A', 'Eyes'], ['B', 'Ears'], ['C', 'Nose'], ['D', 'Hands']], answer: 'C',
    hint: 'Think about what you do when you sniff a flower.',
    explanation: 'We smell with our nose. Eyes are for seeing, ears for hearing and hands for touching.',
    steps: ['Match each body part to a sense.', 'Eyes see, ears hear, hands touch.', 'The nose is the body part for smelling.'],
  },
  {
    key: 'sc-p3-plant-food', subject: 'SC', grade: 'P3', difficulty: 'medium',
    topic: { code: 'SC-P3-PLA', name: 'How plants live' },
    type: 'single_choice',
    stem: 'What do green plants need to make their own food?',
    choices: [['A', 'Sunlight, water and air'], ['B', 'Only soil'], ['C', 'Only water'], ['D', 'Darkness']], answer: 'A',
    hint: 'Plants make food in their leaves using light.',
    explanation: 'Green plants use sunlight, water and carbon dioxide from the air to make their food in their leaves.',
    steps: ['Plants make food in their green leaves.', 'They need light from the Sun to do this.', 'They also need water and a gas from the air, so the answer is sunlight, water and air.'],
  },
  {
    key: 'sc-p3-magnet', subject: 'SC', grade: 'P3', difficulty: 'easy',
    topic: { code: 'SC-P3-MAG', name: 'Magnets' },
    type: 'single_choice',
    stem: 'Which material is pulled towards a magnet?',
    choices: [['A', 'Wood'], ['B', 'Plastic'], ['C', 'Iron'], ['D', 'Glass']], answer: 'C',
    hint: 'Magnets pull some metals.',
    explanation: 'Iron is a magnetic metal, so a magnet pulls it. Wood, plastic and glass are not magnetic.',
    steps: ['Only some metals are magnetic.', 'Wood, plastic and glass are not metals.', 'Iron is a magnetic metal, so it is pulled by the magnet.'],
  },
  {
    key: 'sc-p4-freezing', subject: 'SC', grade: 'P4', difficulty: 'easy',
    topic: { code: 'SC-P4-MAT', name: 'Solids, liquids and gases' },
    type: 'single_choice',
    stem: 'At what temperature does pure water freeze?',
    choices: [['A', '0 °C'], ['B', '10 °C'], ['C', '50 °C'], ['D', '100 °C']], answer: 'A',
    hint: 'Water boils at 100 °C. Freezing happens at a much colder temperature.',
    explanation: 'Pure water freezes into ice at 0 °C. At 100 °C it boils.',
    steps: ['Freezing is when a liquid turns into a solid.', 'Water boils at 100 °C, so freezing must be much colder.', 'Pure water freezes at 0 °C.'],
  },
  {
    key: 'sc-p4-mammal', subject: 'SC', grade: 'P4', difficulty: 'hard',
    topic: { code: 'SC-P4-ANI', name: 'Animal groups' },
    type: 'single_choice',
    stem: 'Which of these animals is a mammal?',
    choices: [['A', 'Shark'], ['B', 'Frog'], ['C', 'Whale'], ['D', 'Eagle']], answer: 'C',
    hint: 'Mammals breathe air with lungs and feed their babies milk.',
    explanation: 'A whale breathes air and feeds its young milk, so it is a mammal, even though it lives in the sea. A shark is a fish, a frog is an amphibian and an eagle is a bird.',
    steps: ['Mammals breathe air and feed their babies milk.', 'A shark breathes with gills, so it is a fish.', 'A whale breathes air and feeds its babies milk, so the whale is the mammal.'],
  },
  {
    key: 'sc-p5-root', subject: 'SC', grade: 'P5', difficulty: 'easy',
    topic: { code: 'SC-P5-PLA', name: 'Parts of a plant' },
    type: 'single_choice',
    stem: 'Which part of a plant takes in water from the soil?',
    choices: [['A', 'Leaf'], ['B', 'Flower'], ['C', 'Stem'], ['D', 'Root']], answer: 'D',
    hint: 'Which part of the plant is in the soil?',
    explanation: 'The roots grow in the soil and take in water. The stem then carries the water up to the leaves.',
    steps: ['Water is in the soil.', 'The part of the plant in the soil is the root.', 'Roots take in the water; the stem carries it upwards.'],
  },
  {
    key: 'sc-p5-producer', subject: 'SC', grade: 'P5', difficulty: 'medium',
    topic: { code: 'SC-P5-ECO', name: 'Food chains' },
    type: 'single_choice',
    stem: 'In the food chain grass → rabbit → fox, which living thing is the producer?',
    choices: [['A', 'Grass'], ['B', 'Rabbit'], ['C', 'Fox'], ['D', 'None of them']], answer: 'A',
    hint: 'A producer makes its own food. Which of these can do that?',
    explanation: 'Grass makes its own food using sunlight, so it is the producer. The rabbit and the fox are consumers because they eat other living things.',
    steps: ['A producer makes its own food; a consumer eats other living things.', 'The rabbit eats grass and the fox eats the rabbit, so both are consumers.', 'Grass makes its own food from sunlight, so grass is the producer.'],
  },
  {
    key: 'sc-p6-closest-planet', subject: 'SC', grade: 'P6', difficulty: 'easy',
    topic: { code: 'SC-P6-SPA', name: 'The Solar System' },
    type: 'single_choice',
    stem: 'Which planet is closest to the Sun?',
    choices: [['A', 'Venus'], ['B', 'Earth'], ['C', 'Mercury'], ['D', 'Mars']], answer: 'C',
    hint: 'The order of the planets from the Sun starts Mercury, Venus, Earth, Mars.',
    explanation: 'Mercury is the first planet from the Sun, then Venus, Earth and Mars.',
    steps: ['List the planets from the Sun outwards.', 'The list starts: Mercury, Venus, Earth, Mars.', 'Mercury is first, so it is closest to the Sun.'],
  },
  {
    key: 'sc-p6-reversible-change', subject: 'SC', grade: 'P6', difficulty: 'hard',
    topic: { code: 'SC-P6-CHG', name: 'Changing materials' },
    type: 'single_choice',
    stem: 'Which of these changes can be reversed?',
    choices: [['A', 'Burning paper'], ['B', 'Melting ice'], ['C', 'Cooking an egg'], ['D', 'Iron rusting']], answer: 'B',
    hint: 'A reversible change can be undone so you get the same material back.',
    explanation: 'Melted ice is water, and freezing it turns it back into ice. Burning, cooking and rusting make new materials, so they cannot be reversed.',
    steps: ['Ask: can you get the original material back?', 'Burnt paper, a cooked egg and rust are new materials, so those changes cannot be undone.', 'Water from melted ice can be frozen into ice again, so melting is reversible.'],
  },
];

export type SampleSeedResult = { questions: number; topics: number; inserted: number };

export async function seedSampleContent(db: Database): Promise<SampleSeedResult> {
  const subjectRows = await db.select({ id: subjects.id, code: subjects.code }).from(subjects);
  const gradeRows = await db.select({ id: gradeLevels.id, code: gradeLevels.code }).from(gradeLevels);
  const subjectId = new Map(subjectRows.map((row) => [row.code, row.id]));
  const gradeId = new Map(gradeRows.map((row) => [row.code, row.id]));
  if (subjectId.size === 0 || gradeId.size === 0) {
    throw new Error('Reference data missing: run seedReferenceData first.');
  }

  // Topics
  const topicDefs = new Map<string, SampleQuestion>();
  for (const question of SAMPLE_QUESTIONS) topicDefs.set(question.topic.code, question);
  await db
    .insert(topics)
    .values(
      [...topicDefs.values()].map((question) => ({
        id: sampleId(`topic:${question.topic.code}`),
        subjectId: subjectId.get(question.subject)!,
        gradeLevelId: gradeId.get(question.grade)!,
        code: question.topic.code,
        name: { en: question.topic.name },
      })),
    )
    .onConflictDoNothing();
  const topicRows = await db
    .select({ id: topics.id, code: topics.code })
    .from(topics)
    .where(inArray(topics.code, [...topicDefs.keys()]));
  const topicId = new Map(topicRows.map((row) => [row.code, row.id]));

  // Questions
  let inserted = 0;
  for (const sample of SAMPLE_QUESTIONS) {
    if (!SUBJECT_AVAILABILITY[sample.subject].includes(sample.grade)) {
      throw new Error(`${sample.key}: ${sample.subject} is not offered at ${sample.grade} (ADR 0005)`);
    }
    const id = sampleId(`question:${sample.key}`);

    await db.transaction(async (tx) => {
      const created = await tx
        .insert(questions)
        .values({
          id,
          subjectId: subjectId.get(sample.subject)!,
          gradeLevelId: gradeId.get(sample.grade)!,
          questionType: sample.type,
          difficulty: sample.difficulty,
          publicationStatus: 'published',
          publishedAt: new Date(),
          isSample: true,
        })
        .onConflictDoNothing()
        .returning({ id: questions.id });
      if (created.length === 0) return; // already seeded

      await tx.insert(questionTranslations).values({
        questionId: id, locale: 'en', stemMd: sample.stem, origin: 'human', reviewStatus: 'approved',
      });

      if (sample.type === 'single_choice') {
        await tx.insert(questionChoices).values(
          sample.choices.map(([label, text], index) => ({
            questionId: id, label, text: { en: text }, sortOrder: index,
          })),
        );
      }

      await tx.insert(answerKeys).values({
        questionId: id,
        correctChoiceLabels: sample.type === 'single_choice' ? [sample.answer] : null,
        acceptedAnswers: sample.type === 'numeric' ? sample.acceptedAnswers : null,
      });

      await tx.insert(answerVerification).values({
        questionId: id,
        state: 'verified',
        provenanceSource: 'sample_content',
        provenanceReference: 'Written and checked by the author of src/lib/db/seeds/sample-content.ts',
      });

      const learning = [
        { kind: 'hint' as const, position: 1, bodyMd: sample.hint },
        { kind: 'explanation' as const, position: 1, bodyMd: sample.explanation },
        ...sample.steps.map((bodyMd, index) => ({ kind: 'tutorial_step' as const, position: index + 1, bodyMd })),
      ];
      await tx.insert(questionLearningContent).values(
        learning.map((item) => ({
          questionId: id, locale: 'en', ...item, origin: 'human' as const, reviewStatus: 'approved' as const,
        })),
      );

      await tx.insert(questionTopics).values({
        questionId: id, topicId: topicId.get(sample.topic.code)!, isPrimary: true,
      });
      inserted += 1;
    });
  }

  return { questions: SAMPLE_QUESTIONS.length, topics: topicDefs.size, inserted };
}

