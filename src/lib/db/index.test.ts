import { describe, it, expect } from 'vitest';

describe('Database Schema', () => {
  it('should export all schema tables', async () => {
    const schema = await import('./schema');
    
    expect(schema).toBeDefined();
    expect(schema.users).toBeDefined();
    expect(schema.sessions).toBeDefined();
    expect(schema.families).toBeDefined();
    expect(schema.subjects).toBeDefined();
    expect(schema.gradeLevels).toBeDefined();
    expect(schema.topics).toBeDefined();
    expect(schema.questions).toBeDefined();
    expect(schema.answerKeys).toBeDefined();
    expect(schema.answerVerification).toBeDefined();
    expect(schema.quizSessions).toBeDefined();
    expect(schema.examPapers).toBeDefined();
    expect(schema.userMastery).toBeDefined();
    expect(schema.studySessions).toBeDefined();
    expect(schema.aiEnrichmentRequests).toBeDefined();
    expect(schema.adminActions).toBeDefined();
  });

  it('should export user role enum values', async () => {
    const { userRoleEnum } = await import('./schema/users');
    expect(userRoleEnum.enumValues).toEqual(['parent', 'student', 'admin']);
  });

  it('should export answer verification state enum values', async () => {
    const { answerVerificationStateEnum } = await import('./schema/questions');
    expect(answerVerificationStateEnum.enumValues).toEqual([
      'unknown',
      'suggested',
      'imported',
      'under_review',
      'verified',
      'rejected'
    ]);
  });

  it('should export mastery level enum values', async () => {
    const { masteryLevelEnum } = await import('./schema/adaptive');
    expect(masteryLevelEnum.enumValues).toEqual([
      'novice',
      'beginner',
      'developing',
      'proficient',
      'advanced',
      'expert'
    ]);
  });
});
