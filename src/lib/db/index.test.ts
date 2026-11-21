import { describe, it, expect } from 'vitest';
import { getTableConfig } from 'drizzle-orm/pg-core';

describe('Database Schema', () => {
  it('exports the core tables', async () => {
    const schema = await import('./schema');
    const expected = [
      'locales', 'users', 'sessions', 'families', 'childInvitations', 'studentProfiles', 'parentalConsent',
      'plans', 'entitlements', 'subjects', 'gradeLevels', 'subjectGradeAvailability', 'topics',
      'sourcePapers', 'contentRightsGrants', 'questions', 'questionTranslations', 'questionChoices',
      'questionAssets', 'answerKeys', 'answerVerification', 'questionLearningContent',
      'practiceSessions', 'practiceSessionItems', 'examPapers', 'userMastery',
      'spacedRepetitionSchedules', 'studySessions', 'aiEnrichmentRequests', 'adminActions',
    ];
    for (const name of expected) {
      expect(schema, name).toHaveProperty(name);
    }
  });

  it('keeps the user role enum', async () => {
    const { userRoleEnum } = await import('./schema/users');
    expect(userRoleEnum.enumValues).toEqual(['parent', 'student', 'admin']);
  });

  it('uses Easy, Medium, Hard difficulty with adaptive as a session mode', async () => {
    const { difficultyLevelEnum, difficultyModeEnum } = await import('./schema');
    expect(difficultyLevelEnum.enumValues).toEqual(['easy', 'medium', 'hard']);
    expect(difficultyModeEnum.enumValues).toEqual(['easy', 'medium', 'hard', 'adaptive']);
  });

  it('offers the confirmed practice modes and feedback modes', async () => {
    const { practiceModeEnum, feedbackModeEnum, PRACTICE_LENGTHS } = await import('./schema');
    expect(practiceModeEnum.enumValues).toEqual(['random', 'topic', 'year', 'subject', 'weak']);
    expect(feedbackModeEnum.enumValues).toEqual(['immediate', 'end_of_session']);
    expect(PRACTICE_LENGTHS).toEqual([5, 10, 20, 30]);
  });

  it('constrains practice length to 5, 10, 20 or 30 in the database', async () => {
    const { practiceSessions } = await import('./schema');
    const checks = getTableConfig(practiceSessions).checks.map((c) => c.name);
    expect(checks).toContain('practice_sessions_length_check');
  });

  it('requires an invitation for every student profile', async () => {
    const { studentProfiles } = await import('./schema');
    const config = getTableConfig(studentProfiles);
    const invitation = config.columns.find((c) => c.name === 'invitation_id');
    expect(invitation?.notNull).toBe(true);
    expect(config.indexes.map((i) => i.config.name)).toContain('student_profiles_invitation_unique_idx');
  });

  it('keeps PDF locations off the questions table', async () => {
    const { questions } = await import('./schema');
    const columns = getTableConfig(questions).columns.map((c) => c.name);
    expect(columns.some((name) => name.includes('file_path') || name.includes('pdf'))).toBe(false);
    expect(columns).toContain('publication_status');
  });

  it('makes every index named *_unique_idx actually unique', async () => {
    const schema = await import('./schema');
    const offenders: string[] = [];
    for (const value of Object.values(schema)) {
      let config;
      try {
        config = getTableConfig(value as Parameters<typeof getTableConfig>[0]);
      } catch {
        continue; // not a table
      }
      for (const index of config.indexes) {
        if (index.config.name?.includes('_unique') && !index.config.unique) offenders.push(index.config.name);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('keeps the answer verification states', async () => {
    const { answerVerificationStateEnum } = await import('./schema/questions');
    expect(answerVerificationStateEnum.enumValues).toEqual([
      'unknown', 'suggested', 'imported', 'under_review', 'verified', 'rejected',
    ]);
  });

  it('keeps the mastery levels', async () => {
    const { masteryLevelEnum } = await import('./schema/adaptive');
    expect(masteryLevelEnum.enumValues).toEqual([
      'novice', 'beginner', 'developing', 'proficient', 'advanced', 'expert',
    ]);
  });
});
