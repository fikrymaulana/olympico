/**
 * Database Seed Script
 * 
 * Seeds initial data for subjects, grade levels, and topics.
 * Run with: npm run db:seed
 */

import { db } from './index';
import { subjects, gradeLevels, topics } from './schema';
import { v4 as uuidv4 } from 'uuid';

async function seed() {
  console.log('Starting database seed...');

  try {
    // Seed Subjects
    console.log('Seeding subjects...');
    const mathSubject = await db.insert(subjects).values({
      code: 'MA',
      name: 'Mathematics',
      nameId: 'Matematika',
      description: 'JISMO Mathematics covering numbers, geometry, measurement, and problem solving',
      color: '#3b82f6', // Blue
      sortOrder: 1,
    }).returning();

    const scienceSubject = await db.insert(subjects).values({
      code: 'SC',
      name: 'Science',
      nameId: 'IPA',
      description: 'JISMO Science covering biology, physics, chemistry, and earth science',
      color: '#22c55e', // Green
      sortOrder: 2,
    }).returning();

    console.log('Subjects seeded successfully');

    // Seed Grade Levels (Primary 1-6)
    console.log('Seeding grade levels...');
    const gradeLevelData = [
      { code: 'P1', name: 'Primary 1', nameId: 'SD Kelas 1', level: 1, ageRange: '6-7 years' },
      { code: 'P2', name: 'Primary 2', nameId: 'SD Kelas 2', level: 2, ageRange: '7-8 years' },
      { code: 'P3', name: 'Primary 3', nameId: 'SD Kelas 3', level: 3, ageRange: '8-9 years' },
      { code: 'P4', name: 'Primary 4', nameId: 'SD Kelas 4', level: 4, ageRange: '9-10 years' },
      { code: 'P5', name: 'Primary 5', nameId: 'SD Kelas 5', level: 5, ageRange: '10-11 years' },
      { code: 'P6', name: 'Primary 6', nameId: 'SD Kelas 6', level: 6, ageRange: '11-12 years' },
    ] as const;

    for (const grade of gradeLevelData) {
      await db.insert(gradeLevels).values({
        ...grade,
        sortOrder: grade.level,
      });
    }

    console.log('Grade levels seeded successfully');

    // Seed Topics (scaffold structure for Mathematics)
    console.log('Seeding topics...');
    
    const mathTopics = [
      // Numbers
      { code: 'MA-NUM', name: 'Numbers', nameId: 'Bilangan', level: 0, path: 'mathematics/numbers' },
      { code: 'MA-NUM-WHOLE', name: 'Whole Numbers', nameId: 'Bilangan Bulat', level: 1, path: 'mathematics/numbers/whole' },
      { code: 'MA-NUM-FRACTION', name: 'Fractions', nameId: 'Pecahan', level: 1, path: 'mathematics/numbers/fractions' },
      { code: 'MA-NUM-DECIMAL', name: 'Decimals', nameId: 'Desimal', level: 1, path: 'mathematics/numbers/decimals' },
      
      // Geometry
      { code: 'MA-GEO', name: 'Geometry', nameId: 'Geometri', level: 0, path: 'mathematics/geometry' },
      { code: 'MA-GEO-2D', name: '2D Shapes', nameId: 'Bangun Datar', level: 1, path: 'mathematics/geometry/2d' },
      { code: 'MA-GEO-3D', name: '3D Shapes', nameId: 'Bangun Ruang', level: 1, path: 'mathematics/geometry/3d' },
      { code: 'MA-GEO-ANGLE', name: 'Angles', nameId: 'Sudut', level: 1, path: 'mathematics/geometry/angles' },
      
      // Measurement
      { code: 'MA-MEAS', name: 'Measurement', nameId: 'Pengukuran', level: 0, path: 'mathematics/measurement' },
      { code: 'MA-MEAS-LENGTH', name: 'Length', nameId: 'Panjang', level: 1, path: 'mathematics/measurement/length' },
      { code: 'MA-MEAS-AREA', name: 'Area', nameId: 'Luas', level: 1, path: 'mathematics/measurement/area' },
      { code: 'MA-MEAS-VOLUME', name: 'Volume', nameId: 'Volume', level: 1, path: 'mathematics/measurement/volume' },
      { code: 'MA-MEAS-TIME', name: 'Time', nameId: 'Waktu', level: 1, path: 'mathematics/measurement/time' },
      
      // Algebra
      { code: 'MA-ALG', name: 'Algebra', nameId: 'Aljabar', level: 0, path: 'mathematics/algebra' },
      { code: 'MA-ALG-PATTERN', name: 'Patterns', nameId: 'Pola', level: 1, path: 'mathematics/algebra/patterns' },
      
      // Data Handling
      { code: 'MA-DATA', name: 'Data Handling', nameId: 'Pengolahan Data', level: 0, path: 'mathematics/data' },
      { code: 'MA-DATA-GRAPH', name: 'Graphs', nameId: 'Grafik', level: 1, path: 'mathematics/data/graphs' },
      
      // Problem Solving
      { code: 'MA-PROB', name: 'Problem Solving', nameId: 'Pemecahan Masalah', level: 0, path: 'mathematics/problem-solving' },
    ];

    // Note: Topics need subjectId and gradeLevelId which are generated
    // This is scaffold data that will be properly linked during full setup
    console.log('Topic scaffold prepared (requires proper linking after initial migration)');

    console.log('Database seed completed successfully!');
    
    return {
      subjects: { math: mathSubject[0], science: scienceSubject[0] },
      gradeLevels: gradeLevelData,
      topics: mathTopics,
    };
  } catch (error) {
    console.error('Error seeding database:', error);
    throw error;
  }
}

// Run seed if called directly
seed()
  .then(() => {
    console.log('Seed completed');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  });

export { seed };
