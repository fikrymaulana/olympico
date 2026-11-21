# JISMO Learning Platform - Database Relationships

> **Status note (2026-11-21).** This diagram describes the pre-redesign scaffold. The schema was redesigned in T-203; see the summary at the top of `DATABASE_SCHEMA.md` and the code in `src/lib/db/schema/`. Relations are declared next to each table in code.

This document describes the relationships between database tables.

## Entity Relationship Diagram

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                           USERS & AUTHENTICATION                                 │
├─────────────────────────────────────────────────────────────────────────────────┤
│                                                                                  │
│   ┌─────────────┐      1:N      ┌──────────────┐                                │
│   │    users    │──────────────▶│   sessions   │                                │
│   └─────────────┘               └──────────────┘                                │
│         │                              │                                         │
│         │ 1:N                          │                                         │
│         ▼                              │                                         │
│   ┌─────────────────────────┐        │                                         │
│   │ email_verification_tokens│        │                                         │
│   └─────────────────────────┘        │                                         │
│         │                              │                                         │
│         │ 1:N                          │                                         │
│         ▼                              │                                         │
│   ┌───────────────────────┐          │                                         │
│   │ password_reset_tokens│          │                                         │
│   └───────────────────────┘          │                                         │
│                                                                                  │
└─────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────────┐
│                           FAMILY MANAGEMENT                                      │
├─────────────────────────────────────────────────────────────────────────────────┤
│                                                                                  │
│   ┌─────────────┐      1:N      ┌────────────────────┐                         │
│   │   families  │──────────────▶│ family_memberships │                         │
│   └─────────────┘               └────────────────────┘                         │
│         │                              │                                         │
│         │                              │ N:1                                     │
│         │                              ▼                                         │
│         │                       ┌─────────────┐                                 │
│         │                       │    users    │                                 │
│         │                       └─────────────┘                                 │
│         │                              │                                         │
│         │ 1:N                          │ 1:1                                     │
│         ▼                              ▼                                         │
│   ┌───────────────────┐      ┌──────────────────┐                             │
│   │ child_invitations │      │ parental_consent │                             │
│   └───────────────────┘      └──────────────────┘                             │
│                                                                                  │
└─────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────────┐
│                           ACADEMIC STRUCTURE                                     │
├─────────────────────────────────────────────────────────────────────────────────┤
│                                                                                  │
│   ┌─────────────┐      1:N      ┌─────────────┐                                │
│   │   subjects  │──────────────▶│   topics    │◀──────────┐                    │
│   └─────────────┘               └─────────────┘           │                    │
│         │                              │                   │                    │
│         │                              │ self-referential  │                    │
│         │                              │  (parent_id)      │                    │
│         │                              └──────────────────┘                    │
│         │                                                                        │
│         │ 1:N                                                                    │
│         ▼                                                                        │
│   ┌──────────────┐      1:N      ┌────────────────┐                            │
│   │ grade_levels │──────────────▶│    topics     │                            │
│   └──────────────┘               └────────────────┘                            │
│                                         │                                        │
│                                         │ closure table                         │
│                                         ▼                                        │
│                                  ┌────────────────┐                            │
│                                  │ topic_hierarchy│                            │
│                                  └────────────────┘                            │
│                                                                                  │
└─────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────────┐
│                           QUESTION BANK                                          │
├─────────────────────────────────────────────────────────────────────────────────┤
│                                                                                  │
│   ┌─────────────┐      N:1      ┌──────────────┐      1:N      ┌────────────┐│
│   │   subjects  │◀──────────────│   questions  │──────────────▶│ question_  ││
│   └─────────────┘               └──────────────┘               │  versions  ││
│                                  │                              └────────────┘│
│                                  │ 1:N                                         │
│                                  ├──────────────────────────┐                 │
│                                  │                          │                 │
│                                  ▼                          ▼                 │
│                           ┌──────────────┐         ┌────────────────┐        │
│                           │  question_   │         │ question_      │        │
│                           │   choices    │         │  assets        │        │
│                           └──────────────┘         └────────────────┘        │
│                                  │                                           │
│                                  │                                           │
│                                  ▼                                           │
│   ┌─────────────┐      1:1      ┌──────────────┐      1:N      ┌────────────┐│
│   │  questions  │──────────────▶│ answer_keys  │──────────────▶│ answer_key_││
│   └─────────────┘               └──────────────┘               │  versions ││
│         │                              │                        └────────────┘│
│         │                              │ 1:1                                   │
│         │                              ▼                                        │
│         │                      ┌──────────────────┐                            │
│         └─────────────────────▶│ answer_          │                            │
│                                │ verification    │                            │
│                                └──────────────────┘                            │
│                                                                                  │
│   ┌─────────────┐      M:N      ┌──────────────┐                               │
│   │   topics    │◀─────────────│  question_   │                               │
│   └─────────────┘              │   topics     │                               │
│                                └──────────────┘                               │
│                                                                                  │
│   ┌─────────────┐      M:N      ┌──────────────┐      N:1      ┌────────────┐│
│   │  questions  │◀─────────────│  question_   │───────────────▶│  subjects  ││
│   └─────────────┘              │  eligibility │               │grade_levels││
│                                └──────────────┘               └────────────┘│
│                                                                                  │
└─────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────────┐
│                           QUIZ ENGINE                                            │
├─────────────────────────────────────────────────────────────────────────────────┤
│                                                                                  │
│   ┌─────────────┐      1:N      ┌──────────────┐      1:N      ┌────────────┐│
│   │    users    │──────────────▶│ quiz_sessions │──────────────▶│quiz_attempts│
│   └─────────────┘               └──────────────┘               └────────────┘│
│                                        │                              │        │
│                                        │ N:1                          │ 1:N    │
│                                        ▼                              ▼        │
│                                 ┌──────────────┐               ┌──────────────┐│
│                                 │   subjects   │               │quiz_responses││
│                                 │ grade_levels │               └──────────────┘│
│                                 └──────────────┘                               │
│                                                                                  │
│   ┌─────────────┐      1:N      ┌──────────────┐      1:N      ┌────────────┐│
│   │    users    │──────────────▶│  practice_   │──────────────▶│  practice_ ││
│   └─────────────┘               │   sessions   │               │  attempts  ││
│                                 └──────────────┘               └────────────┘│
│                                                                                  │
└─────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────────┐
│                           MOCK EXAM ENGINE                                       │
├─────────────────────────────────────────────────────────────────────────────────┤
│                                                                                  │
│   ┌─────────────┐      1:N      ┌──────────────┐      1:N      ┌────────────┐│
│   │ exam_papers │──────────────▶│exam_sections │──────────────▶│exam_       ││
│   └─────────────┘               └──────────────┘               │ questions  ││
│         │                              │                        └────────────┘│
│         │ N:1                          │                               │        │
│         ▼                              │                               │        │
│   ┌──────────────┐                    │                               │        │
│   │   subjects   │                    │                               │        │
│   │ grade_levels │                    │                               │        │
│   └──────────────┘                    │                               │        │
│                                        │                               │        │
│                                        │                               │        │
│   ┌─────────────┐      1:N      ┌──────────────┐      1:N      ┌────────────┐│
│   │ exam_papers │──────────────▶│exam_sessions │──────────────▶│exam_attempts│
│   └─────────────┘               └──────────────┘               └────────────┘│
│         │                              │                              │        │
│         │ N:1                          │                              │ 1:N    │
│         ▼                              ▼                              ▼        │
│   ┌─────────────┐               ┌──────────────┐               ┌──────────────┐│
│   │    users    │               │exam_timers   │               │exam_responses││
│   └─────────────┘               └──────────────┘               └──────────────┘│
│                                                                                  │
└─────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────────┐
│                           ADAPTIVE LEARNING                                      │
├─────────────────────────────────────────────────────────────────────────────────┤
│                                                                                  │
│   ┌─────────────┐      1:N      ┌──────────────┐                               │
│   │    users    │──────────────▶│ user_mastery │                               │
│   └─────────────┘               └──────────────┘                               │
│                                        │                                        │
│                                        │ N:1                                    │
│                                        ▼                                        │
│                                 ┌──────────────┐                               │
│                                 │   topics     │                               │
│                                 │  subjects    │                               │
│                                 └──────────────┘                               │
│                                                                                  │
│   ┌─────────────┐      1:N      ┌──────────────────────────┐                  │
│   │    users    │──────────────▶│spaced_repetition_schedules│                  │
│   └─────────────┘               └──────────────────────────┘                  │
│                                        │                                        │
│                                        │ N:1                                    │
│                                        ▼                                        │
│                                 ┌──────────────┐                               │
│                                 │  questions   │                               │
│                                 │   topics     │                               │
│                                 └──────────────┘                               │
│                                                                                  │
│   ┌─────────────┐      1:N      ┌──────────────┐                               │
│   │    users    │──────────────▶│ difficulty_   │                               │
│   └─────────────┘               │ adjustments   │                               │
│                                 └──────────────┘                               │
│                                        │                                        │
│                                        │ N:1                                    │
│                                        ▼                                        │
│                                 ┌──────────────┐                               │
│                                 │  subjects    │                               │
│                                 │grade_levels  │                               │
│                                 └──────────────┘                               │
│                                                                                  │
│   ┌─────────────┐      1:N      ┌──────────────┐      1:N      ┌────────────┐│
│   │    users    │──────────────▶│learning_paths│──────────────▶│ learning_  ││
│   └─────────────┘               └──────────────┘               │ path_      ││
│                                        │                       │recommendations│
│                                        │ N:1                   └────────────┘│
│                                        ▼                                        │
│                                 ┌──────────────┐                               │
│                                 │  subjects    │                               │
│                                 │grade_levels  │                               │
│                                 │   topics     │                               │
│                                 └──────────────┘                               │
│                                                                                  │
└─────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────────┐
│                           ANALYTICS                                              │
├─────────────────────────────────────────────────────────────────────────────────┤
│                                                                                  │
│   ┌─────────────┐      1:N      ┌──────────────┐                               │
│   │    users    │──────────────▶│study_sessions│                               │
│   └─────────────┘               └──────────────┘                               │
│                                        │                                        │
│                                        │ N:1                                    │
│                                        ▼                                        │
│                                 ┌──────────────┐                               │
│                                 │   subjects   │                               │
│                                 └──────────────┘                               │
│                                                                                  │
│   ┌─────────────┐      1:N      ┌──────────────┐                               │
│   │    users    │──────────────▶│topic_analytics│                              │
│   └─────────────┘               └──────────────┘                               │
│                                        │                                        │
│                                        │ N:1                                    │
│                                        ▼                                        │
│                                 ┌──────────────┐                               │
│                                 │   topics     │                               │
│                                 │  subjects    │                               │
│                                 └──────────────┘                               │
│                                                                                  │
│   ┌─────────────┐      1:N      ┌──────────────┐                               │
│   │    users    │──────────────▶│daily_summaries│                              │
│   └─────────────┘               └──────────────┘                               │
│                                                                                  │
│   ┌─────────────┐      1:N      ┌──────────────┐                               │
│   │    users    │──────────────▶│weekly_summaries│                             │
│   └─────────────┘               └──────────────┘                               │
│                                                                                  │
│   ┌─────────────┐      1:N      ┌──────────────────┐                            │
│   │    users    │──────────────▶│ user_activity_log │                           │
│   └─────────────┘               └──────────────────┘                            │
│                                                                                  │
└─────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────────┐
│                           AI INTEGRATION                                         │
├─────────────────────────────────────────────────────────────────────────────────┤
│                                                                                  │
│   ┌──────────────┐      1:N      ┌─────────────────────┐      1:N      ┌────────┐│
│   │  questions   │──────────────▶│ai_enrichment_requests│──────────────▶│  ai_   ││
│   └──────────────┘               └─────────────────────┘               │enrichment││
│          │                              │                             │ reviews ││
│          │                              │                             └────────┘│
│          │ 1:N                          │                                       │
│          ▼                              ▼                                        │
│   ┌──────────────┐               ┌──────────────────┐                           │
│   │ answer_keys  │               │  ai_usage_log    │                           │
│   └──────────────┘               └──────────────────┘                           │
│                                         │                                        │
│                                         │ N:1                                    │
│                                         ▼                                        │
│                                  ┌────────────────┐                            │
│                                  │ai_configuration│                            │
│                                  └────────────────┘                            │
│                                                                                  │
└─────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────────┐
│                           ADMINISTRATION                                          │
├─────────────────────────────────────────────────────────────────────────────────┤
│                                                                                  │
│   ┌─────────────┐      1:N      ┌──────────────┐                               │
│   │    users    │──────────────▶│admin_actions │                               │
│   │  (admins)   │               └──────────────┘                               │
│   └─────────────┘                                                              │
│                                                                                  │
│   ┌─────────────┐      1:N      ┌──────────────┐                               │
│   │    users    │──────────────▶│  audit_logs  │                               │
│   └─────────────┘               └──────────────┘                               │
│                                                                                  │
│   ┌─────────────┐      1:N      ┌──────────────────┐                            │
│   │    users    │──────────────▶│feedback_submissions│                           │
│   └─────────────┘               └──────────────────┘                            │
│         │                              │                                        │
│         │                              │ N:1                                    │
│         │                              ▼                                        │
│         │                       ┌──────────────┐                               │
│         │                       │  questions   │                               │
│         │                       │ answer_keys  │                               │
│         │                       └──────────────┘                               │
│         │                                                                        │
│         │ 1:N                                                                    │
│         ▼                                                                        │
│   ┌───────────────────┐      ┌──────────────┐                               │
│   │correction_requests│─────▶│  questions   │                               │
│   └───────────────────┘      │ answer_keys  │                               │
│                              └──────────────┘                               │
│                                                                                  │
└─────────────────────────────────────────────────────────────────────────────────┘
```

## Relationship Types

### One-to-Many (1:N)
A single record in the parent table can be referenced by multiple records in the child table.

Examples:
- User → Sessions (one user can have many sessions)
- Family → Family Memberships (one family can have many members)
- Subject → Topics (one subject can have many topics)
- Question → Question Versions (one question can have many versions)

### Many-to-One (N:1)
Multiple records in the child table can reference a single record in the parent table.

Examples:
- Sessions → User (many sessions can belong to one user)
- Topics → Subject (many topics can belong to one subject)
- Questions → Grade Level (many questions can be for one grade level)

### One-to-One (1:1)
A single record in one table corresponds to exactly one record in another table.

Examples:
- Question → Answer Key (one question has one primary answer key)
- Question → Answer Verification (one question has one verification record)

### Many-to-Many (M:N)
Multiple records in one table can be associated with multiple records in another table, typically through a junction table.

Examples:
- Questions ↔ Topics (via `question_topics` table)
- Questions ↔ Grade Levels (via `question_eligibility` table)

### Self-Referential
A table that references itself for hierarchical relationships.

Examples:
- Topics → Topics (parent_id for topic hierarchy)

## Foreign Key Constraints

All foreign key relationships use the following cascade rules:

- **CASCADE**: When parent is deleted, all children are deleted
  - Used for: Sessions, Tokens, Family Memberships, Quiz/Exam Attempts

- **RESTRICT**: Cannot delete parent if children exist
  - Used for: Questions (cannot delete subject if questions exist)

- **SET NULL**: Set reference to null when parent is deleted
  - Used for: Analytics (keep historical data when subject is deleted)

## Indexes

The following indexes are defined for performance:

### Primary Indexes
All `id` columns are primary keys with automatic indexing.

### Foreign Key Indexes
All foreign key columns have indexes for efficient joins.

### Performance Indexes
Additional indexes on:
- `users.email` (unique, for authentication lookups)
- `sessions.token` (unique, for session validation)
- `questions` composite (subject, grade, year, season, paper, number)
- `answer_verification.state` (for filtering by verification status)
- `spaced_repetition_schedules.next_review_at` (for scheduling)
- `study_sessions.started_at` (for time-based queries)
- `daily_summaries` composite (user, date)
- `weekly_summaries` composite (user, week_start_date)

## Data Integrity

### Not Null Constraints
Critical fields like `user_id`, `subject_id`, `email`, `created_at` have NOT NULL constraints.

### Unique Constraints
- `users.email` - Each email can only have one account
- `sessions.token` - Session tokens must be unique
- `subjects.code` - Subject codes must be unique
- `grade_levels.code` - Grade codes must be unique

### Check Constraints
- `mastery_score` must be between 0 and 100
- `score_percentage` must be between 0 and 100
- `confidence_score` must be between 0 and 1 (where applicable)

### Enum Constraints
Enum types enforce valid values for:
- User roles: 'parent', 'student', 'admin'
- Question types: 'multiple_choice', 'short_answer', 'essay'
- Verification states: 'unknown', 'suggested', 'imported', 'under_review', 'verified', 'rejected'
- Session statuses: 'pending', 'in_progress', 'completed', 'abandoned', 'expired'
- Mastery levels: 'novice', 'beginner', 'developing', 'proficient', 'advanced', 'expert'
