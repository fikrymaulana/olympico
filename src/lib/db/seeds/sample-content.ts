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
export const sampleId = (key: string) => uuidv5(`jismo-sample:${key}`, SAMPLE_NAMESPACE);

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
  // ==================== Batch 2 (T-403): three more per subject and grade ====================
  // Mathematics
  {
    key: 'ma-p1-birds', subject: 'MA', grade: 'P1', difficulty: 'easy',
    topic: { code: 'MA-P1-ADD', name: 'Adding small numbers' },
    type: 'single_choice',
    stem: 'There are 5 birds on a tree. 2 more birds come. How many birds are on the tree now?',
    choices: [['A', '3'], ['B', '6'], ['C', '7'], ['D', '8']], answer: 'C',
    hint: 'More birds are coming, so the number gets bigger. Count on from 5.',
    explanation: '5 + 2 = 7, so there are 7 birds on the tree.',
    steps: ['Start at 5, the birds already on the tree.', 'Count on 2 more: 6, 7.', 'There are 7 birds.'],
  },
  {
    key: 'ma-p1-crayons', subject: 'MA', grade: 'P1', difficulty: 'medium',
    topic: { code: 'MA-P1-SUB', name: 'Taking away' },
    type: 'single_choice',
    stem: 'Lina has 9 crayons. She gives 4 crayons to her brother. How many crayons does Lina have now?',
    choices: [['A', '4'], ['B', '5'], ['C', '6'], ['D', '13']], answer: 'B',
    hint: 'Giving crayons away means Lina has fewer. Count back from 9.',
    explanation: '9 − 4 = 5, so Lina has 5 crayons.',
    steps: ['Start at 9.', 'Count back 4: 8, 7, 6, 5.', 'Lina has 5 crayons.'],
  },
  {
    key: 'ma-p1-missing-odd', subject: 'MA', grade: 'P1', difficulty: 'hard',
    topic: { code: 'MA-P1-PAT', name: 'Number patterns' },
    type: 'single_choice',
    stem: 'What number is missing? 1, 3, 5, __, 9',
    choices: [['A', '6'], ['B', '7'], ['C', '8'], ['D', '10']], answer: 'B',
    hint: 'Look at how much the numbers go up by each time.',
    explanation: 'The numbers go up by 2: 1, 3, 5, 7, 9. The missing number is 7.',
    steps: ['From 1 to 3 is 2 more, and from 3 to 5 is 2 more.', 'So the next number is 5 + 2 = 7.', 'Check: 7 + 2 = 9, which matches the last number.'],
  },
  {
    key: 'ma-p2-cat-legs', subject: 'MA', grade: 'P2', difficulty: 'easy',
    topic: { code: 'MA-P2-MUL', name: 'Equal groups' },
    type: 'single_choice',
    stem: 'Each cat has 4 legs. How many legs do 3 cats have?',
    choices: [['A', '7'], ['B', '10'], ['C', '12'], ['D', '16']], answer: 'C',
    hint: 'Count in fours, once for each cat.',
    explanation: '3 groups of 4 is 3 × 4 = 12 legs.',
    steps: ['Each cat has 4 legs.', 'Count in fours for 3 cats: 4, 8, 12.', '3 cats have 12 legs.'],
  },
  {
    key: 'ma-p2-bus', subject: 'MA', grade: 'P2', difficulty: 'medium',
    topic: { code: 'MA-P2-SUB', name: 'Taking away' },
    type: 'single_choice',
    stem: 'A bus has 35 people on it. At a stop, 12 people get off. How many people are still on the bus?',
    choices: [['A', '23'], ['B', '27'], ['C', '47'], ['D', '13']], answer: 'A',
    hint: 'People getting off means fewer are left. Take away the tens, then the ones.',
    explanation: '35 − 12 = 23, so 23 people are still on the bus.',
    steps: ['Take away 10 first: 35 − 10 = 25.', 'Then take away the other 2: 25 − 2 = 23.', '23 people are still on the bus.'],
  },
  {
    key: 'ma-p2-lesson-end', subject: 'MA', grade: 'P2', difficulty: 'hard',
    topic: { code: 'MA-P2-TIM', name: 'Telling the time' },
    type: 'single_choice',
    stem: 'A lesson starts at 8:00 and lasts 45 minutes. What time does it end?',
    choices: [['A', '8:30'], ['B', '8:45'], ['C', '9:00'], ['D', '9:15']], answer: 'B',
    hint: 'There are 60 minutes in an hour. Is 45 minutes more or less than an hour?',
    explanation: '45 minutes after 8:00 is 8:45, because 45 minutes is less than one hour.',
    steps: ['The lesson starts at 8:00.', '45 minutes is less than 60 minutes, so it ends before 9:00.', 'Add 45 minutes to 8:00 to get 8:45.'],
  },
  {
    key: 'ma-p3-dot-pattern', subject: 'MA', grade: 'P3', difficulty: 'hard',
    topic: { code: 'MA-P3-PAT', name: 'Number sequences' },
    type: 'single_choice',
    stem: 'The 1st shape in a pattern has 2 dots. Each shape has 3 more dots than the shape before. How many dots does the 6th shape have?',
    choices: [['A', '15'], ['B', '17'], ['C', '18'], ['D', '20']], answer: 'B',
    hint: 'How many times are 3 dots added to get from the 1st shape to the 6th?',
    explanation: 'From the 1st to the 6th shape, 3 dots are added 5 times: 2 + 5 × 3 = 17.',
    steps: ['The shapes go 2, 5, 8, 11, 14, 17.', 'Or: from shape 1 to shape 6 there are 5 jumps of 3, which is 15.', '2 + 15 = 17 dots.'],
  },
  {
    key: 'ma-p3-quarter', subject: 'MA', grade: 'P3', difficulty: 'medium',
    topic: { code: 'MA-P3-FRA', name: 'Fractions of a whole' },
    type: 'single_choice',
    stem: 'What is one quarter (1/4) of 12?',
    choices: [['A', '3'], ['B', '4'], ['C', '6'], ['D', '8']], answer: 'A',
    hint: 'One quarter means one of 4 equal parts. Share 12 into 4 equal groups.',
    explanation: '12 ÷ 4 = 3, so one quarter of 12 is 3.',
    steps: ['A quarter is 1 of 4 equal parts.', 'Share 12 into 4 equal groups: each group has 3.', 'So 1/4 of 12 is 3.'],
  },
  {
    key: 'ma-p3-six-sevens', subject: 'MA', grade: 'P3', difficulty: 'easy',
    topic: { code: 'MA-P3-MUL', name: 'Times tables' },
    type: 'single_choice',
    stem: 'What is 6 × 7?',
    choices: [['A', '36'], ['B', '42'], ['C', '48'], ['D', '13']], answer: 'B',
    hint: 'You may know 6 × 6. Add one more 6.',
    explanation: '6 × 7 = 42.',
    steps: ['6 × 6 = 36.', '6 × 7 is one more 6: 36 + 6.', '36 + 6 = 42.'],
  },
  {
    key: 'ma-p4-rectangle-area', subject: 'MA', grade: 'P4', difficulty: 'easy',
    topic: { code: 'MA-P4-ARE', name: 'Area' },
    type: 'single_choice',
    stem: 'A rectangle is 5 cm long and 3 cm wide. What is its area?',
    choices: [['A', '8 cm²'], ['B', '15 cm²'], ['C', '16 cm²'], ['D', '30 cm²']], answer: 'B',
    hint: 'Area of a rectangle = length × width.',
    explanation: '5 × 3 = 15, so the area is 15 cm².',
    steps: ['Area counts the squares inside the shape.', 'For a rectangle, multiply length by width: 5 × 3.', '5 × 3 = 15, so the area is 15 cm².'],
  },
  {
    key: 'ma-p4-decimal-sum', subject: 'MA', grade: 'P4', difficulty: 'medium',
    topic: { code: 'MA-P4-DAD', name: 'Adding decimals' },
    type: 'single_choice',
    stem: 'What is 2.5 + 1.75?',
    choices: [['A', '3.25'], ['B', '4.25'], ['C', '4.5'], ['D', '3.75']], answer: 'B',
    hint: 'Write 2.5 as 2.50 so both numbers have two decimal places, then add.',
    explanation: '2.50 + 1.75 = 4.25.',
    steps: ['Line up the decimal points: 2.50 and 1.75.', 'Add the hundredths and tenths: 0.50 + 0.75 = 1.25.', 'Add the ones: 2 + 1 + 1.25 = 4.25.'],
  },
  {
    key: 'ma-p4-square-perimeter', subject: 'MA', grade: 'P4', difficulty: 'easy',
    topic: { code: 'MA-P4-MEA', name: 'Perimeter' },
    type: 'numeric',
    stem: 'A square has sides that are 6 cm long. What is its perimeter in centimetres?',
    acceptedAnswers: ['24'],
    hint: 'A square has 4 sides that are all the same length.',
    explanation: '4 × 6 = 24, so the perimeter is 24 cm.',
    steps: ['A square has 4 equal sides.', 'Each side is 6 cm.', '4 × 6 = 24 cm.'],
  },
  {
    key: 'ma-p5-walkers', subject: 'MA', grade: 'P5', difficulty: 'hard',
    topic: { code: 'MA-P5-PCT', name: 'Percentages' },
    type: 'single_choice',
    stem: 'A class has 40 pupils. 35% of them walk to school. How many pupils walk to school?',
    choices: [['A', '12'], ['B', '14'], ['C', '16'], ['D', '35']], answer: 'B',
    hint: 'Find 10% first, then build up to 35%.',
    explanation: '10% of 40 is 4, so 30% is 12 and 5% is 2. 12 + 2 = 14 pupils.',
    steps: ['10% of 40 = 4.', '30% = 3 × 4 = 12, and 5% = half of 4 = 2.', '35% = 12 + 2 = 14 pupils.'],
  },
  {
    key: 'ma-p5-rectangle-angles', subject: 'MA', grade: 'P5', difficulty: 'medium',
    topic: { code: 'MA-P5-ANG', name: 'Angles in shapes' },
    type: 'single_choice',
    stem: 'What do the four angles inside a rectangle add up to?',
    choices: [['A', '180°'], ['B', '270°'], ['C', '360°'], ['D', '90°']], answer: 'C',
    hint: 'Every angle in a rectangle is a right angle.',
    explanation: 'A rectangle has 4 right angles: 4 × 90° = 360°.',
    steps: ['Each corner of a rectangle is a right angle, 90°.', 'There are 4 corners.', '4 × 90° = 360°.'],
  },
  {
    key: 'ma-p5-mean', subject: 'MA', grade: 'P5', difficulty: 'hard',
    topic: { code: 'MA-P5-AVE', name: 'Averages' },
    type: 'single_choice',
    stem: 'What is the mean of 4, 7, 9 and 12?',
    choices: [['A', '7'], ['B', '8'], ['C', '9'], ['D', '32']], answer: 'B',
    hint: 'Add the numbers, then share the total equally between how many numbers there are.',
    explanation: '4 + 7 + 9 + 12 = 32, and 32 ÷ 4 = 8.',
    steps: ['Add them: 4 + 7 + 9 + 12 = 32.', 'There are 4 numbers.', 'Mean = 32 ÷ 4 = 8.'],
  },
  {
    key: 'ma-p6-simplify-ratio', subject: 'MA', grade: 'P6', difficulty: 'medium',
    topic: { code: 'MA-P6-RAT', name: 'Ratio' },
    type: 'single_choice',
    stem: 'Write the ratio 12 : 18 in its simplest form.',
    choices: [['A', '2 : 3'], ['B', '3 : 2'], ['C', '4 : 6'], ['D', '6 : 9']], answer: 'A',
    hint: 'Find the biggest number that divides both 12 and 18.',
    explanation: 'Both numbers divide by 6: 12 ÷ 6 = 2 and 18 ÷ 6 = 3, so 12 : 18 = 2 : 3.',
    steps: ['The biggest number that divides 12 and 18 is 6.', '12 ÷ 6 = 2 and 18 ÷ 6 = 3.', 'The simplest form is 2 : 3. (4 : 6 is equal, but not simplest.)'],
  },
  {
    key: 'ma-p6-box-volume', subject: 'MA', grade: 'P6', difficulty: 'medium',
    topic: { code: 'MA-P6-VOL', name: 'Volume' },
    type: 'numeric',
    stem: 'A box is 4 cm long, 3 cm wide and 2 cm high. What is its volume in cubic centimetres?',
    acceptedAnswers: ['24'],
    hint: 'Volume of a cuboid = length × width × height.',
    explanation: '4 × 3 × 2 = 24, so the volume is 24 cm³.',
    steps: ['Multiply length by width: 4 × 3 = 12.', 'Multiply by the height: 12 × 2 = 24.', 'The volume is 24 cm³.'],
  },
  {
    key: 'ma-p6-equation', subject: 'MA', grade: 'P6', difficulty: 'hard',
    topic: { code: 'MA-P6-ALG', name: 'Simple equations' },
    type: 'single_choice',
    stem: 'If 3n + 4 = 19, what is n?',
    choices: [['A', '4'], ['B', '5'], ['C', '6'], ['D', '7']], answer: 'B',
    hint: 'Undo the steps in reverse: first take away 4, then divide by 3.',
    explanation: '3n = 19 − 4 = 15, so n = 15 ÷ 3 = 5.',
    steps: ['Take 4 away from both sides: 3n = 15.', 'Divide both sides by 3: n = 5.', 'Check: 3 × 5 + 4 = 19.'],
  },

  // Science
  {
    key: 'sc-p2-shared-need', subject: 'SC', grade: 'P2', difficulty: 'medium',
    topic: { code: 'SC-P2-LIV', name: 'Living and non-living things' },
    type: 'single_choice',
    stem: 'Which of these do both plants and animals need to stay alive?',
    choices: [['A', 'Water'], ['B', 'Soil'], ['C', 'Fur'], ['D', 'Leaves']], answer: 'A',
    hint: 'Think of something you need every day that a plant needs too.',
    explanation: 'All living things need water. Soil is needed by many plants but not by animals, and only some animals have fur.',
    steps: ['Plants need water, light and air.', 'Animals need water, food and air.', 'The one both need from the list is water.'],
  },
  {
    key: 'sc-p2-raincoat', subject: 'SC', grade: 'P2', difficulty: 'hard',
    topic: { code: 'SC-P2-MAT', name: 'Everyday materials' },
    type: 'single_choice',
    stem: 'Which material would be best for making a raincoat?',
    choices: [['A', 'Paper'], ['B', 'Cotton wool'], ['C', 'Plastic'], ['D', 'Bread']], answer: 'C',
    hint: 'A raincoat must stop water getting through.',
    explanation: 'Plastic is waterproof, so rain cannot soak through it. Paper and cotton wool soak up water.',
    steps: ['A raincoat must keep you dry.', 'Paper and cotton wool soak up water; bread is not a material for clothes.', 'Plastic is waterproof, so it is the best choice.'],
  },
  {
    key: 'sc-p2-not-living', subject: 'SC', grade: 'P2', difficulty: 'medium',
    topic: { code: 'SC-P2-LIV', name: 'Living and non-living things' },
    type: 'single_choice',
    stem: 'Which of these is not a living thing?',
    choices: [['A', 'A cat'], ['B', 'A mushroom'], ['C', 'A bicycle'], ['D', 'A flower']], answer: 'C',
    hint: 'Which one never grows or needs food?',
    explanation: 'A bicycle does not grow, eat or make new bicycles. Cats, mushrooms and flowers are all alive.',
    steps: ['Living things grow and need food or water.', 'A cat, a mushroom and a flower all grow.', 'A bicycle does not, so it is not living.'],
  },
  {
    key: 'sc-p3-north-poles', subject: 'SC', grade: 'P3', difficulty: 'hard',
    topic: { code: 'SC-P3-MAG', name: 'Magnets' },
    type: 'single_choice',
    stem: 'Two magnets are held with their north poles facing each other. What happens?',
    choices: [['A', 'They pull together'], ['B', 'They push apart'], ['C', 'Nothing happens'], ['D', 'They become one magnet']], answer: 'B',
    hint: 'Do the same poles attract or repel?',
    explanation: 'The same poles repel, so two north poles push each other apart. Opposite poles attract.',
    steps: ['Every magnet has a north pole and a south pole.', 'Opposite poles (north and south) pull together.', 'The same poles (north and north) push apart.'],
  },
  {
    key: 'sc-p3-shadow', subject: 'SC', grade: 'P3', difficulty: 'medium',
    topic: { code: 'SC-P3-LGT', name: 'Light and shadows' },
    type: 'single_choice',
    stem: 'How is a shadow made?',
    choices: [['A', 'Light passes through glass'], ['B', 'An object blocks the light'], ['C', 'The Sun goes down'], ['D', 'A mirror reflects the light']], answer: 'B',
    hint: 'Think about what happens when you stand between a lamp and a wall.',
    explanation: 'Light travels in straight lines. When an object blocks it, a dark area with no light, the shadow, forms behind the object.',
    steps: ['Light travels in straight lines.', 'An object that light cannot pass through blocks it.', 'The dark area behind the object, where light cannot reach, is the shadow.'],
  },
  {
    key: 'sc-p3-seeds', subject: 'SC', grade: 'P3', difficulty: 'easy',
    topic: { code: 'SC-P3-PLA', name: 'How plants live' },
    type: 'single_choice',
    stem: 'Which part of a flowering plant makes seeds?',
    choices: [['A', 'Root'], ['B', 'Stem'], ['C', 'Flower'], ['D', 'Leaf']], answer: 'C',
    hint: 'Where do fruits and seeds start to grow?',
    explanation: 'The flower makes seeds. After it is pollinated, part of the flower grows into a fruit with seeds inside.',
    steps: ['Roots take in water and leaves make food.', 'The stem holds the plant up.', 'The flower is where seeds are made.'],
  },
  {
    key: 'sc-p4-evaporation', subject: 'SC', grade: 'P4', difficulty: 'medium',
    topic: { code: 'SC-P4-MAT', name: 'Solids, liquids and gases' },
    type: 'single_choice',
    stem: 'What is it called when a liquid turns into a gas?',
    choices: [['A', 'Freezing'], ['B', 'Melting'], ['C', 'Evaporation'], ['D', 'Condensation']], answer: 'C',
    hint: 'Think about a puddle drying in the sun.',
    explanation: 'Evaporation is a liquid turning into a gas, like a puddle drying up. Condensation is the opposite.',
    steps: ['Freezing is liquid to solid; melting is solid to liquid.', 'Condensation is gas to liquid.', 'Liquid to gas is evaporation.'],
  },
  {
    key: 'sc-p4-birds', subject: 'SC', grade: 'P4', difficulty: 'medium',
    topic: { code: 'SC-P4-ANI', name: 'Animal groups' },
    type: 'single_choice',
    stem: 'An animal has feathers and wings and lays eggs. Which group does it belong to?',
    choices: [['A', 'Mammals'], ['B', 'Birds'], ['C', 'Fish'], ['D', 'Insects']], answer: 'B',
    hint: 'Which group is the only one with feathers?',
    explanation: 'Only birds have feathers. Birds also have wings and lay eggs.',
    steps: ['Look for the feature only one group has.', 'Feathers are found only on birds.', 'So the animal is a bird.'],
  },
  {
    key: 'sc-p4-cold-glass', subject: 'SC', grade: 'P4', difficulty: 'hard',
    topic: { code: 'SC-P4-MAT', name: 'Solids, liquids and gases' },
    type: 'single_choice',
    stem: 'Water drops form on the outside of a glass of iced water. Where does the water come from?',
    choices: [['A', 'It leaks through the glass'], ['B', 'Water vapour in the air condenses'], ['C', 'The glass melts'], ['D', 'The ice breaks the glass']], answer: 'B',
    hint: 'The air has water in it that you cannot see. What happens when it touches something cold?',
    explanation: 'Air contains water vapour. When it touches the cold glass it cools and condenses into liquid drops.',
    steps: ['Air contains water vapour, a gas you cannot see.', 'The outside of the glass is cold.', 'The vapour cools on the glass and condenses into water drops.'],
  },
  {
    key: 'sc-p5-predator', subject: 'SC', grade: 'P5', difficulty: 'hard',
    topic: { code: 'SC-P5-ECO', name: 'Food chains' },
    type: 'single_choice',
    stem: 'In the food chain leaves → caterpillar → bird → cat, which animal is a predator of the caterpillar?',
    choices: [['A', 'Leaves'], ['B', 'Bird'], ['C', 'Cat'], ['D', 'None of them']], answer: 'B',
    hint: 'The arrow points from what is eaten to what eats it.',
    explanation: 'The arrow from caterpillar points to bird, so the bird eats the caterpillar. That makes the bird its predator.',
    steps: ['An arrow means "is eaten by".', 'Caterpillar → bird means the caterpillar is eaten by the bird.', 'An animal that eats another is its predator, so it is the bird.'],
  },
  {
    key: 'sc-p5-leaves-job', subject: 'SC', grade: 'P5', difficulty: 'medium',
    topic: { code: 'SC-P5-PLA', name: 'Parts of a plant' },
    type: 'single_choice',
    stem: 'What is the main job of the leaves of a plant?',
    choices: [['A', 'Hold the plant in the soil'], ['B', 'Make food for the plant'], ['C', 'Make seeds'], ['D', 'Carry water to the roots']], answer: 'B',
    hint: 'Leaves are green and face the light. What do they use the light for?',
    explanation: 'Leaves use sunlight, water and carbon dioxide to make food for the plant.',
    steps: ['Roots hold the plant and take in water.', 'Flowers make seeds.', 'Leaves use sunlight to make the plant’s food.'],
  },
  {
    key: 'sc-p5-heart', subject: 'SC', grade: 'P5', difficulty: 'easy',
    topic: { code: 'SC-P5-BOD', name: 'The human body' },
    type: 'single_choice',
    stem: 'Which organ pumps blood around the body?',
    choices: [['A', 'Lungs'], ['B', 'Stomach'], ['C', 'Heart'], ['D', 'Brain']], answer: 'C',
    hint: 'You can feel it beating in your chest.',
    explanation: 'The heart is a muscle that pumps blood around the body. The lungs take in air.',
    steps: ['The lungs are for breathing; the stomach is for digesting food.', 'The brain controls the body.', 'The heart pumps the blood.'],
  },
  {
    key: 'sc-p6-day-night', subject: 'SC', grade: 'P6', difficulty: 'medium',
    topic: { code: 'SC-P6-SPA', name: 'The Solar System' },
    type: 'single_choice',
    stem: 'Why do we have day and night?',
    choices: [['A', 'The Earth spins on its axis'], ['B', 'The Sun moves around the Earth'], ['C', 'The Moon blocks the Sun'], ['D', 'Clouds cover the Sun']], answer: 'A',
    hint: 'The Earth is moving in two ways. Which movement takes one day?',
    explanation: 'The Earth spins once every 24 hours. The side facing the Sun has day; the side facing away has night.',
    steps: ['The Earth spins on its axis once every 24 hours.', 'Only half of the Earth faces the Sun at a time.', 'That half has day, and the other half has night.'],
  },
  {
    key: 'sc-p6-sieve', subject: 'SC', grade: 'P6', difficulty: 'medium',
    topic: { code: 'SC-P6-CHG', name: 'Changing materials' },
    type: 'single_choice',
    stem: 'Which mixture can be separated using a sieve?',
    choices: [['A', 'Salt dissolved in water'], ['B', 'Sand and pebbles'], ['C', 'Sugar in tea'], ['D', 'Milk']], answer: 'B',
    hint: 'A sieve lets small things through and keeps big things back.',
    explanation: 'Sand grains pass through the holes of a sieve but pebbles do not. Dissolved salt or sugar cannot be sieved out.',
    steps: ['A sieve separates pieces of different sizes.', 'Salt and sugar that are dissolved are too small to catch.', 'Sand and pebbles are different sizes, so a sieve separates them.'],
  },
  {
    key: 'sc-p6-circuit', subject: 'SC', grade: 'P6', difficulty: 'hard',
    topic: { code: 'SC-P6-ELC', name: 'Electric circuits' },
    type: 'single_choice',
    stem: 'A bulb in a simple circuit does not light up. Which of these could be the reason?',
    choices: [['A', 'The circuit is complete'], ['B', 'There is a gap in the circuit'], ['C', 'The wires are made of copper'], ['D', 'The battery is connected']], answer: 'B',
    hint: 'Electricity needs an unbroken path to flow around.',
    explanation: 'Electricity only flows around a complete loop. A gap breaks the loop, so the bulb stays off.',
    steps: ['Electricity flows only around a complete circuit.', 'Copper wires and a connected battery help it flow.', 'A gap breaks the circuit, so the bulb cannot light.'],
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

