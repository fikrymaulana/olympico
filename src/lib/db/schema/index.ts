/**
 * Database Schema Index
 * 
 * Exports all schema tables, relations, and types.
 * This file is used by Drizzle ORM for migrations and queries.
 */

// Users & Authentication
export * from './users';

// Family Management
export * from './families';

// Academic Structure
export * from './academic';

// Question Bank
export * from './questions';

// Quiz Engine
export * from './quiz';

// Mock Exam Engine
export * from './exams';

// Adaptive Learning
export * from './adaptive';

// Analytics
export * from './analytics';

// AI Integration
export * from './ai';

// Administration
export * from './admin';

// Import all tables for Drizzle
import { users, sessions, emailVerificationTokens, passwordResetTokens } from './users';
import { families, familyMemberships, childInvitations, parentalConsent } from './families';
import { subjects, gradeLevels, topics, topicHierarchy } from './academic';
import {
  questions,
  questionVersions,
  questionChoices,
  questionAssets,
  answerKeys,
  answerKeyVersions,
  answerVerification,
  questionTopics,
  questionEligibility,
} from './questions';
import { quizSessions, quizAttempts, quizResponses, practiceSessions, practiceAttempts } from './quiz';
import {
  examPapers,
  examSections,
  examQuestions,
  examSessions,
  examAttempts,
  examResponses,
  examTimers,
} from './exams';
import {
  userMastery,
  spacedRepetitionSchedules,
  difficultyAdjustments,
  learningPaths,
  learningPathRecommendations,
} from './adaptive';
import {
  studySessions,
  topicAnalytics,
  dailySummaries,
  weeklySummaries,
  userActivityLog,
} from './analytics';
import {
  aiEnrichmentRequests,
  aiEnrichmentReviews,
  aiConfiguration,
  aiUsageLog,
} from './ai';
import {
  adminActions,
  auditLogs,
  feedbackSubmissions,
  correctionRequests,
} from './admin';

// Complete schema object for Drizzle
export const schema = {
  // Users & Authentication
  users,
  sessions,
  emailVerificationTokens,
  passwordResetTokens,
  
  // Family Management
  families,
  familyMemberships,
  childInvitations,
  parentalConsent,
  
  // Academic Structure
  subjects,
  gradeLevels,
  topics,
  topicHierarchy,
  
  // Question Bank
  questions,
  questionVersions,
  questionChoices,
  questionAssets,
  answerKeys,
  answerKeyVersions,
  answerVerification,
  questionTopics,
  questionEligibility,
  
  // Quiz Engine
  quizSessions,
  quizAttempts,
  quizResponses,
  practiceSessions,
  practiceAttempts,
  
  // Mock Exam Engine
  examPapers,
  examSections,
  examQuestions,
  examSessions,
  examAttempts,
  examResponses,
  examTimers,
  
  // Adaptive Learning
  userMastery,
  spacedRepetitionSchedules,
  difficultyAdjustments,
  learningPaths,
  learningPathRecommendations,
  
  // Analytics
  studySessions,
  topicAnalytics,
  dailySummaries,
  weeklySummaries,
  userActivityLog,
  
  // AI Integration
  aiEnrichmentRequests,
  aiEnrichmentReviews,
  aiConfiguration,
  aiUsageLog,
  
  // Administration
  adminActions,
  auditLogs,
  feedbackSubmissions,
  correctionRequests,
};
