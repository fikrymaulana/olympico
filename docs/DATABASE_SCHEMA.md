# JISMO Learning Platform - Database Schema

> **Status (updated 2026-11-21, T-203/T-205).** The schema was redesigned for the confirmed requirements. The authoritative definition is the code in `src/lib/db/schema/` and the first migration `drizzle/0000_initial_schema.sql` (59 tables, 42 enum types). The migration was applied to a real PostgreSQL engine (PGlite, in memory) and its constraints were exercised; it has **not** been applied to any persistent database. The detailed per-table sections further below describe the **pre-redesign** scaffold and are kept for history; where they disagree with the summary here, the summary and the code win.

## Current schema summary (2026-11-21)

| Module (file) | Tables | Purpose |
|---|---|---|
| `i18n.ts` | `locales` | Supported languages. `LocalizedText` jsonb type for short labels |
| `users.ts` | `users`, `sessions`, `email_verification_tokens`, `password_reset_tokens` | Accounts; `users.preferred_locale` added |
| `families.ts` | `families`, `family_memberships`, `child_invitations`, `parental_consent`, `student_profiles` | Invite-only children; hashed invitation tokens; consent form version |
| `billing.ts` | `plans`, `plan_features`, `entitlements` | Payment-ready, no provider |
| `academic.ts` | `subjects`, `grade_levels`, `topics`, `topic_hierarchy`, `subject_grade_availability` | Localized names; Science P2 to P6 as data |
| `content.ts` | `source_papers`, `content_rights_grants` | Paper provenance (admin-only PDF), rights scope |
| `questions.ts` | `question_contexts`, `question_context_translations`, `questions`, `question_translations`, `question_versions`, `question_assets`, `question_choices`, `answer_keys`, `answer_key_versions`, `answer_verification`, `question_learning_content`, `question_topics` | Shared question bank with publication workflow |
| `practice.ts` | `practice_sessions`, `practice_session_items` | Modes, lengths, feedback, difficulty, hint usage |
| `exams.ts` | `exam_papers`, `exam_sections`, `exam_questions`, `exam_sessions`, `exam_attempts`, `exam_responses`, `exam_timers` | Original-paper and custom exams; timer, pause and review rules |
| `adaptive.ts` | `user_mastery`, `spaced_repetition_schedules`, `difficulty_adjustments`, `learning_paths`, `learning_path_recommendations` | Unchanged except unique indexes |
| `analytics.ts`, `ai.ts`, `admin.ts` | as before | Unchanged except unique indexes |

**Removed in the redesign:** `quiz_sessions`, `quiz_attempts`, `quiz_responses`, old `practice_sessions`/`practice_attempts` (replaced by `practice.ts`), `question_eligibility` (duplicated subject/grade on `questions`), Indonesian `*_id` columns (replaced by `LocalizedText`), `questions.source_file_path` (moved to `source_papers.pdf_storage_key`), explanation columns on `answer_keys` (moved to `question_learning_content`).

**Rules enforced by the database:** practice length in (5, 10, 20, 30); topic and year modes need their filter; original-paper exams need a source paper; countdown exams need a duration; limited pauses need a limit; every student profile has a unique invitation; every index named `*_unique*` is unique (unit-tested). The CHECK constraints were added to the migration by hand because drizzle-kit 0.22 does not emit them (KI-051).

**Seed order:** run `npm run db:seed` after migrating. Practice sessions default to locale `en`, which must exist in `locales`.

This document provides a comprehensive overview of all database tables and their columns.

## Table of Contents

1. [Users & Authentication](#users--authentication)
2. [Family Management](#family-management)
3. [Academic Structure](#academic-structure)
4. [Question Bank](#question-bank)
5. [Quiz Engine](#quiz-engine)
6. [Mock Exam Engine](#mock-exam-engine)
7. [Adaptive Learning](#adaptive-learning)
8. [Analytics](#analytics)
9. [AI Integration](#ai-integration)
10. [Administration](#administration)

---

## Users & Authentication

### users
Primary user accounts table.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key, auto-generated |
| email | text | Unique email address |
| password_hash | text | Hashed password (bcrypt) |
| role | enum | 'parent', 'student', 'admin' |
| first_name | text | User's first name |
| last_name | text | User's last name |
| display_name | text | Optional display name |
| avatar_url | text | URL to avatar image |
| email_verified | boolean | Whether email is verified |
| email_verified_at | timestamptz | When email was verified |
| is_active | boolean | Account active status |
| last_login_at | timestamptz | Last login timestamp |
| created_at | timestamptz | Record creation timestamp |
| updated_at | timestamptz | Record update timestamp |

### sessions
Active user sessions.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | Foreign key to users |
| token | text | Unique session token |
| user_agent | text | Browser user agent |
| ip_address | text | Client IP address |
| expires_at | timestamptz | Session expiration |
| created_at | timestamptz | Session creation |

### email_verification_tokens
Tokens for email verification.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | Foreign key to users |
| token | text | Unique verification token |
| expires_at | timestamptz | Token expiration |
| created_at | timestamptz | Token creation |

### password_reset_tokens
Tokens for password reset.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | Foreign key to users |
| token | text | Unique reset token |
| expires_at | timestamptz | Token expiration |
| created_at | timestamptz | Token creation |

---

## Family Management

### families
Family groups for parent-child relationships.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| name | text | Family name |
| created_by | uuid | Foreign key to users (creator) |
| created_at | timestamptz | Creation timestamp |
| updated_at | timestamptz | Update timestamp |

### family_memberships
User membership in families.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| family_id | uuid | Foreign key to families |
| user_id | uuid | Foreign key to users |
| role | enum | 'parent' or 'child' |
| joined_at | timestamptz | Join timestamp |
| is_active | boolean | Membership status |

### child_invitations
Pending child account invitations.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| family_id | uuid | Foreign key to families |
| invited_by | uuid | Foreign key to users (parent) |
| child_email | text | Child's email |
| child_first_name | text | Child's first name |
| child_last_name | text | Child's last name |
| status | enum | 'pending', 'accepted', 'rejected', 'expired' |
| token | text | Unique invitation token |
| expires_at | timestamptz | Invitation expiration |
| responded_at | timestamptz | Response timestamp |
| created_at | timestamptz | Creation timestamp |

### parental_consent
Parental consent records.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| child_id | uuid | Foreign key to users |
| parent_id | uuid | Foreign key to users |
| family_id | uuid | Foreign key to families |
| consent_type | text | Type of consent |
| status | enum | 'pending', 'granted', 'revoked' |
| granted_at | timestamptz | Grant timestamp |
| revoked_at | timestamptz | Revocation timestamp |
| ip_address | text | Consent IP address |
| user_agent | text | Browser user agent |
| created_at | timestamptz | Creation timestamp |
| updated_at | timestamptz | Update timestamp |

---

## Academic Structure

### subjects
Academic subjects (Mathematics, Science).

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| code | enum | 'MA', 'SC' |
| name | text | Subject name |
| name_id | text | Indonesian name |
| description | text | Subject description |
| icon_url | text | Icon image URL |
| color | text | Hex color for UI |
| sort_order | integer | Display order |
| is_active | boolean | Active status |
| created_at | timestamptz | Creation timestamp |
| updated_at | timestamptz | Update timestamp |

### grade_levels
Grade levels (Primary 1-6).

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| code | enum | 'P1' through 'P6' |
| name | text | Grade name |
| name_id | text | Indonesian name |
| level | integer | Numeric level (1-6) |
| description | text | Grade description |
| age_range | text | Expected age range |
| sort_order | integer | Display order |
| is_active | boolean | Active status |
| created_at | timestamptz | Creation timestamp |
| updated_at | timestamptz | Update timestamp |

### topics
Hierarchical topic structure.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| subject_id | uuid | Foreign key to subjects |
| grade_level_id | uuid | Foreign key to grade_levels |
| parent_id | uuid | Self-reference for hierarchy |
| code | text | Topic code (e.g., 'MA-P1-NUM-001') |
| name | text | Topic name |
| name_id | text | Indonesian name |
| description | text | Topic description |
| description_id | text | Indonesian description |
| level | integer | Hierarchy level (0 = root) |
| path | text | Materialized path |
| sort_order | integer | Display order |
| is_active | boolean | Active status |
| created_at | timestamptz | Creation timestamp |
| updated_at | timestamptz | Update timestamp |

### topic_hierarchy
Closure table for efficient hierarchical queries.

| Column | Type | Description |
|--------|------|-------------|
| ancestor_id | uuid | Ancestor topic ID |
| descendant_id | uuid | Descendant topic ID |
| depth | integer | Distance from ancestor |
| created_at | timestamptz | Creation timestamp |

---

## Question Bank

### questions
Central question repository.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| subject_id | uuid | Foreign key to subjects |
| grade_level_id | uuid | Foreign key to grade_levels |
| paper_year | integer | JISMO paper year |
| paper_season | text | 'Spring' or 'Autumn' |
| paper_code | text | Paper code (e.g., 'MA1') |
| question_number | smallint | Question number in paper |
| question_type | enum | 'multiple_choice', 'short_answer', 'essay' |
| question_text | text | Question text content |
| question_text_html | text | HTML formatted text |
| difficulty | enum | 'easy', 'medium', 'hard', 'challenge' |
| points | integer | Point value |
| source_file_path | text | Original PDF path |
| source_page_number | integer | PDF page number |
| current_version_id | uuid | Current version reference |
| is_active | boolean | Active status |
| created_at | timestamptz | Creation timestamp |
| updated_at | timestamptz | Update timestamp |

### question_versions
Question version history.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| question_id | uuid | Foreign key to questions |
| version_number | integer | Version number |
| question_text | text | Question text |
| question_text_html | text | HTML formatted text |
| changed_by | uuid | User who made change |
| change_reason | text | Reason for change |
| created_at | timestamptz | Creation timestamp |

### question_choices
Multiple choice options.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| question_id | uuid | Foreign key to questions |
| label | text | Choice label (A, B, C, D, E) |
| choice_text | text | Choice text |
| choice_text_html | text | HTML formatted text |
| sort_order | integer | Display order |
| image_url | text | Choice image URL |
| created_at | timestamptz | Creation timestamp |

### question_assets
Question images and media.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| question_id | uuid | Foreign key to questions |
| asset_type | enum | 'image', 'diagram', 'table', 'graph' |
| storage_key | text | MinIO object key |
| original_file_name | text | Original filename |
| mime_type | text | File MIME type |
| file_size_bytes | integer | File size |
| width | integer | Image width |
| height | integer | Image height |
| alt_text | text | Accessibility alt text |
| alt_text_id | text | Indonesian alt text |
| position | text | Position in question |
| sort_order | integer | Display order |
| created_at | timestamptz | Creation timestamp |

### answer_keys
Correct answers and explanations.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| question_id | uuid | Foreign key to questions |
| correct_choice_label | text | Correct choice(s) |
| correct_answer_text | text | Text answer |
| explanation | text | Solution explanation |
| explanation_html | text | HTML formatted explanation |
| explanation_id | text | Indonesian explanation |
| current_version_id | uuid | Current version reference |
| created_at | timestamptz | Creation timestamp |
| updated_at | timestamptz | Update timestamp |

### answer_key_versions
Answer version history.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| answer_key_id | uuid | Foreign key to answer_keys |
| version_number | integer | Version number |
| correct_choice_label | text | Correct choice(s) |
| correct_answer_text | text | Text answer |
| explanation | text | Explanation |
| explanation_html | text | HTML explanation |
| changed_by | uuid | User who made change |
| change_reason | text | Reason for change |
| created_at | timestamptz | Creation timestamp |

### answer_verification
Answer verification workflow.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| question_id | uuid | Foreign key to questions |
| state | enum | 'unknown', 'suggested', 'imported', 'under_review', 'verified', 'rejected' |
| provenance_source | text | Answer source |
| provenance_details | json | Source metadata |
| confidence_score | json | AI confidence score |
| submitted_by | uuid | Submitter user ID |
| reviewed_by | uuid | Reviewer user ID |
| reviewed_at | timestamptz | Review timestamp |
| review_notes | text | Review notes |
| rejection_reason | text | Rejection reason |
| created_at | timestamptz | Creation timestamp |
| updated_at | timestamptz | Update timestamp |

### question_topics
Question-topic relationships.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| question_id | uuid | Foreign key to questions |
| topic_id | uuid | Foreign key to topics |
| relevance_score | integer | Relevance (0-100) |
| created_at | timestamptz | Creation timestamp |

### question_eligibility
Question eligibility rules.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| question_id | uuid | Foreign key to questions |
| subject_id | uuid | Foreign key to subjects |
| grade_level_id | uuid | Foreign key to grade_levels |
| is_eligible | boolean | Eligibility status |
| reason | text | Eligibility reason |
| created_at | timestamptz | Creation timestamp |

---

## Quiz Engine

### quiz_sessions
Practice quiz sessions.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | Foreign key to users |
| subject_id | uuid | Foreign key to subjects |
| grade_level_id | uuid | Foreign key to grade_levels |
| session_name | text | Session name |
| total_questions | integer | Number of questions |
| time_limit_minutes | integer | Time limit (null = unlimited) |
| status | enum | 'pending', 'in_progress', 'completed', 'abandoned', 'expired' |
| started_at | timestamptz | Start timestamp |
| completed_at | timestamptz | Completion timestamp |
| expires_at | timestamptz | Expiration timestamp |
| total_correct | integer | Correct answers |
| total_incorrect | integer | Incorrect answers |
| total_skipped | integer | Skipped answers |
| score_percentage | integer | Score percentage |
| created_at | timestamptz | Creation timestamp |
| updated_at | timestamptz | Update timestamp |

### quiz_attempts
Individual question attempts in quizzes.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| session_id | uuid | Foreign key to quiz_sessions |
| question_id | uuid | Foreign key to questions |
| question_order | integer | Question order |
| selected_choice_id | uuid | Selected choice ID |
| text_answer | text | Text answer |
| is_correct | boolean | Correctness |
| points_earned | integer | Points earned |
| first_viewed_at | timestamptz | First view timestamp |
| answered_at | timestamptz | Answer timestamp |
| time_spent_seconds | integer | Time spent |
| is_bookmarked | boolean | Bookmarked |
| user_notes | text | User notes |
| created_at | timestamptz | Creation timestamp |
| updated_at | timestamptz | Update timestamp |

### quiz_responses
Detailed response history.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| attempt_id | uuid | Foreign key to quiz_attempts |
| response_data | json | Response data |
| client_timestamp | timestamptz | Client timestamp |
| time_spent_ms | integer | Time in milliseconds |
| device_type | text | Device type |
| user_agent | text | Browser user agent |
| created_at | timestamptz | Creation timestamp |

### practice_sessions
Adaptive practice sessions.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | Foreign key to users |
| mode | enum | 'topic_practice', 'random_practice', 'adaptive_practice', 'review_mode' |
| subject_id | uuid | Foreign key to subjects |
| grade_level_id | uuid | Foreign key to grade_levels |
| topic_ids | json | Array of topic IDs |
| questions_per_session | integer | Questions per session |
| difficulty_filter | text | Difficulty filter |
| status | enum | 'pending', 'in_progress', 'completed', 'abandoned', 'expired' |
| started_at | timestamptz | Start timestamp |
| completed_at | timestamptz | Completion timestamp |
| questions_answered | integer | Questions answered |
| correct_answers | integer | Correct answers |
| created_at | timestamptz | Creation timestamp |
| updated_at | timestamptz | Update timestamp |

### practice_attempts
Practice question attempts.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| session_id | uuid | Foreign key to practice_sessions |
| question_id | uuid | Foreign key to questions |
| selected_choice_id | uuid | Selected choice |
| text_answer | text | Text answer |
| is_correct | boolean | Correctness |
| answered_at | timestamptz | Answer timestamp |
| time_spent_seconds | integer | Time spent |
| show_explanation | boolean | Show explanation |
| user_rating | smallint | User rating (1-5) |
| created_at | timestamptz | Creation timestamp |

---

## Mock Exam Engine

### exam_papers
Mock exam paper definitions.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| title | text | Exam title |
| description | text | Exam description |
| subject_id | uuid | Foreign key to subjects |
| grade_level_id | uuid | Foreign key to grade_levels |
| paper_year | integer | Original paper year |
| paper_season | text | 'Spring' or 'Autumn' |
| total_duration_minutes | integer | Total duration |
| total_questions | integer | Total questions |
| total_points | integer | Total points |
| passing_score | integer | Passing score percentage |
| instructions | text | Instructions text |
| instructions_html | text | HTML instructions |
| status | enum | 'draft', 'published', 'archived' |
| published_at | timestamptz | Publication timestamp |
| is_public | boolean | Public availability |
| access_code | text | Optional access code |
| created_at | timestamptz | Creation timestamp |
| updated_at | timestamptz | Update timestamp |

### exam_sections
Exam sections.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| paper_id | uuid | Foreign key to exam_papers |
| title | text | Section title |
| description | text | Section description |
| section_type | enum | 'multiple_choice', 'short_answer', 'mixed' |
| duration_minutes | integer | Section duration |
| question_count | integer | Question count |
| total_points | integer | Total points |
| sort_order | integer | Display order |
| instructions | text | Section instructions |
| created_at | timestamptz | Creation timestamp |

### exam_questions
Questions in exam sections.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| section_id | uuid | Foreign key to exam_sections |
| question_id | uuid | Foreign key to questions |
| sort_order | integer | Question order |
| points | integer | Point value |
| created_at | timestamptz | Creation timestamp |

### exam_sessions
User exam sessions.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| paper_id | uuid | Foreign key to exam_papers |
| user_id | uuid | Foreign key to users |
| status | enum | 'registered', 'in_progress', 'completed', 'abandoned', 'expired' |
| started_at | timestamptz | Start timestamp |
| completed_at | timestamptz | Completion timestamp |
| expires_at | timestamptz | Expiration timestamp |
| current_section_id | uuid | Current section |
| current_question_order | integer | Current question |
| total_correct | integer | Correct count |
| total_incorrect | integer | Incorrect count |
| total_skipped | integer | Skipped count |
| points_earned | integer | Points earned |
| total_points | integer | Total points |
| score_percentage | integer | Score percentage |
| passed | boolean | Pass/fail status |
| device_type | text | Device type |
| user_agent | text | Browser user agent |
| ip_address | text | Client IP |
| created_at | timestamptz | Creation timestamp |
| updated_at | timestamptz | Update timestamp |

### exam_attempts
Question attempts in exams.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| session_id | uuid | Foreign key to exam_sessions |
| question_id | uuid | Foreign key to questions |
| section_id | uuid | Foreign key to exam_sections |
| question_order | integer | Question order |
| selected_choice_id | uuid | Selected choice |
| text_answer | text | Text answer |
| is_correct | boolean | Correctness |
| points_earned | integer | Points earned |
| first_viewed_at | timestamptz | First view |
| answered_at | timestamptz | Answer timestamp |
| time_spent_seconds | integer | Time spent |
| is_flagged | boolean | Flagged for review |
| created_at | timestamptz | Creation timestamp |
| updated_at | timestamptz | Update timestamp |

### exam_responses
Detailed exam responses.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| attempt_id | uuid | Foreign key to exam_attempts |
| response_data | json | Response data |
| client_timestamp | timestamptz | Client timestamp |
| time_spent_ms | integer | Time in milliseconds |
| created_at | timestamptz | Creation timestamp |

### exam_timers
Exam timer tracking.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| session_id | uuid | Foreign key to exam_sessions |
| scope | text | 'overall' or 'section' |
| section_id | uuid | Section ID if applicable |
| total_seconds | integer | Total seconds |
| remaining_seconds | integer | Remaining seconds |
| is_paused | boolean | Paused status |
| paused_at | timestamptz | Pause timestamp |
| total_paused_seconds | integer | Total paused time |
| last_updated_at | timestamptz | Last update |
| created_at | timestamptz | Creation timestamp |

---

## Adaptive Learning

### user_mastery
Topic mastery tracking.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | Foreign key to users |
| topic_id | uuid | Foreign key to topics |
| subject_id | uuid | Foreign key to subjects |
| mastery_level | enum | 'novice', 'beginner', 'developing', 'proficient', 'advanced', 'expert' |
| mastery_score | real | Score 0-100 |
| total_attempts | integer | Total attempts |
| correct_attempts | integer | Correct attempts |
| incorrect_attempts | integer | Incorrect attempts |
| total_time_spent_seconds | integer | Time spent |
| last_attempt_at | timestamptz | Last attempt |
| confidence_score | real | Confidence level |
| created_at | timestamptz | Creation timestamp |
| updated_at | timestamptz | Update timestamp |

### spaced_repetition_schedules
Spaced repetition data.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | Foreign key to users |
| question_id | uuid | Foreign key to questions |
| topic_id | uuid | Foreign key to topics |
| ease_factor | real | SM-2 ease factor |
| interval | integer | Days until review |
| repetitions | integer | Consecutive correct |
| next_review_at | timestamptz | Next review date |
| last_review_at | timestamptz | Last review date |
| review_count | integer | Total reviews |
| lapses | integer | Times forgotten |
| is_active | boolean | Active status |
| created_at | timestamptz | Creation timestamp |
| updated_at | timestamptz | Update timestamp |

### difficulty_adjustments
Dynamic difficulty settings.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | Foreign key to users |
| subject_id | uuid | Foreign key to subjects |
| grade_level_id | uuid | Foreign key to grade_levels |
| base_difficulty | text | Starting difficulty |
| current_difficulty | text | Current difficulty |
| recent_accuracy | real | Recent accuracy |
| recent_speed | real | Recent speed |
| streak_correct | integer | Correct streak |
| streak_incorrect | integer | Incorrect streak |
| adjustment_factor | real | Adjustment amount |
| adjustment_reason | text | Adjustment reason |
| adjustment_history | json | History of changes |
| created_at | timestamptz | Creation timestamp |
| updated_at | timestamptz | Update timestamp |

### learning_paths
Personalized learning paths.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | Foreign key to users |
| subject_id | uuid | Foreign key to subjects |
| grade_level_id | uuid | Foreign key to grade_levels |
| name | text | Path name |
| description | text | Path description |
| status | enum | 'not_started', 'in_progress', 'completed', 'paused' |
| milestones | json | Ordered milestones |
| total_milestones | integer | Total milestones |
| completed_milestones | integer | Completed count |
| progress_percentage | real | Progress percentage |
| estimated_hours | real | Estimated duration |
| spent_hours | real | Time spent |
| started_at | timestamptz | Start timestamp |
| completed_at | timestamptz | Completion timestamp |
| target_completion_at | timestamptz | Target date |
| created_at | timestamptz | Creation timestamp |
| updated_at | timestamptz | Update timestamp |

### learning_path_recommendations
Learning recommendations.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | Foreign key to users |
| learning_path_id | uuid | Foreign key to learning_paths |
| topic_id | uuid | Foreign key to topics |
| type | enum | 'practice_topic', 'review_weak_area', 'take_mock_exam', 'spaced_review', 'new_topic' |
| title | text | Recommendation title |
| description | text | Recommendation description |
| priority | integer | Priority (higher = more important) |
| relevance_score | real | Relevance (0-1) |
| reason | text | Recommendation reason |
| context_data | json | Additional context |
| is_shown | boolean | Shown to user |
| is_dismissed | boolean | Dismissed by user |
| is_completed | boolean | Completed status |
| shown_at | timestamptz | Shown timestamp |
| dismissed_at | timestamptz | Dismissed timestamp |
| completed_at | timestamptz | Completed timestamp |
| expires_at | timestamptz | Expiration |
| created_at | timestamptz | Creation timestamp |

---

## Analytics

### study_sessions
Study session tracking.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | Foreign key to users |
| session_type | enum | 'practice', 'quiz', 'mock_exam', 'review' |
| subject_id | uuid | Foreign key to subjects |
| started_at | timestamptz | Start timestamp |
| ended_at | timestamptz | End timestamp |
| duration_seconds | integer | Duration in seconds |
| questions_answered | integer | Questions answered |
| questions_correct | integer | Correct answers |
| questions_incorrect | integer | Incorrect answers |
| score_percentage | real | Score percentage |
| device_type | text | Device type |
| platform | text | Platform |
| session_data | json | Session state |
| created_at | timestamptz | Creation timestamp |

### topic_analytics
Per-topic analytics.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | Foreign key to users |
| topic_id | uuid | Foreign key to topics |
| subject_id | uuid | Foreign key to subjects |
| total_questions | integer | Total questions |
| correct_answers | integer | Correct answers |
| incorrect_answers | integer | Incorrect answers |
| skipped_answers | integer | Skipped answers |
| accuracy | real | Accuracy percentage |
| total_time_seconds | integer | Time spent |
| average_time_seconds | real | Average time |
| first_attempt_accuracy | real | First attempt accuracy |
| recent_accuracy | real | Recent accuracy |
| improvement_trend | real | Improvement trend |
| session_count | integer | Session count |
| last_attempt_at | timestamptz | Last attempt |
| created_at | timestamptz | Creation timestamp |
| updated_at | timestamptz | Update timestamp |

### daily_summaries
Daily statistics.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | Foreign key to users |
| date | date | Summary date |
| subject_id | uuid | Foreign key to subjects |
| total_study_seconds | integer | Study time |
| session_count | integer | Session count |
| questions_answered | integer | Questions answered |
| questions_correct | integer | Correct answers |
| questions_incorrect | integer | Incorrect answers |
| average_score | real | Average score |
| best_score | real | Best score |
| daily_goal_met | boolean | Goal achieved |
| daily_goal_seconds | integer | Goal time |
| created_at | timestamptz | Creation timestamp |
| updated_at | timestamptz | Update timestamp |

### weekly_summaries
Weekly statistics.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | Foreign key to users |
| week_start_date | date | Week start (Monday) |
| week_end_date | date | Week end (Sunday) |
| subject_id | uuid | Foreign key to subjects |
| total_study_seconds | integer | Study time |
| total_sessions | integer | Session count |
| active_days | integer | Days with activity |
| total_questions | integer | Total questions |
| total_correct | integer | Correct answers |
| total_incorrect | integer | Incorrect answers |
| average_score | real | Average score |
| best_score | real | Best score |
| improvement_percentage | real | Improvement vs previous week |
| current_streak | integer | Consecutive days |
| longest_streak | integer | Longest streak |
| weekly_goal_met | boolean | Goal achieved |
| weekly_goal_seconds | integer | Goal time |
| created_at | timestamptz | Creation timestamp |
| updated_at | timestamptz | Update timestamp |

### user_activity_log
Detailed activity logging.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | Foreign key to users |
| activity_type | text | Activity type |
| activity_category | text | Activity category |
| subject_id | uuid | Foreign key to subjects |
| resource_id | uuid | Related resource ID |
| resource_type | text | Resource type |
| activity_data | json | Activity data |
| session_id | text | Session ID |
| device_id | text | Device ID |
| ip_address | text | Client IP |
| user_agent | text | Browser user agent |
| created_at | timestamptz | Creation timestamp |

---

## AI Integration

### ai_enrichment_requests
AI processing requests.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| question_id | uuid | Foreign key to questions |
| answer_key_id | uuid | Foreign key to answer_keys |
| task_type | enum | 'answer_suggestion', 'explanation_generation', 'translation', 'topic_classification', 'difficulty_assessment', 'alt_text_generation' |
| input_prompt | text | Input prompt |
| input_context | json | Input context |
| model_name | text | AI model name |
| model_parameters | json | Model parameters |
| output_data | json | Output data |
| output_tokens | integer | Token count |
| status | enum | 'pending', 'processing', 'completed', 'failed', 'cancelled' |
| error_message | text | Error message |
| confidence_score | real | Confidence (0-1) |
| processing_started_at | timestamptz | Processing start |
| processing_completed_at | timestamptz | Processing end |
| processing_time_ms | integer | Processing time |
| estimated_cost | real | Cost in USD |
| requested_by | uuid | Requester ID |
| created_at | timestamptz | Creation timestamp |
| updated_at | timestamptz | Update timestamp |

### ai_enrichment_reviews
AI output reviews.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| request_id | uuid | Foreign key to ai_enrichment_requests |
| reviewed_by | uuid | Reviewer ID |
| status | enum | 'pending', 'approved', 'rejected', 'needs_revision' |
| review_notes | text | Review notes |
| accuracy_score | integer | Accuracy (1-5) |
| relevance_score | integer | Relevance (1-5) |
| clarity_score | integer | Clarity (1-5) |
| feedback | text | Feedback |
| revision_request | json | Revision request |
| reviewed_at | timestamptz | Review timestamp |
| is_applied | boolean | Applied status |
| applied_at | timestamptz | Applied timestamp |
| applied_by | uuid | Applier ID |
| created_at | timestamptz | Creation timestamp |

### ai_configuration
AI model configuration.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| name | text | Configuration name |
| display_name | text | Display name |
| description | text | Description |
| provider | text | Provider name |
| model_name | text | Model name |
| model_version | text | Model version |
| default_parameters | json | Default parameters |
| daily_limit | integer | Daily usage limit |
| monthly_limit | integer | Monthly limit |
| cost_per_1k_input_tokens | real | Input cost |
| cost_per_1k_output_tokens | real | Output cost |
| is_active | boolean | Active status |
| last_health_check | timestamptz | Last check |
| health_status | text | Health status |
| created_at | timestamptz | Creation timestamp |
| updated_at | timestamptz | Update timestamp |

### ai_usage_log
AI usage tracking.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| request_id | uuid | Foreign key to ai_enrichment_requests |
| configuration_id | uuid | Foreign key to ai_configuration |
| input_tokens | integer | Input tokens |
| output_tokens | integer | Output tokens |
| total_tokens | integer | Total tokens |
| cost | real | Cost in USD |
| success | boolean | Success status |
| error_message | text | Error message |
| processing_time_ms | integer | Processing time |
| user_id | uuid | User ID |
| question_id | uuid | Question ID |
| created_at | timestamptz | Creation timestamp |

---

## Administration

### admin_actions
Admin action logging.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| admin_id | uuid | Foreign key to users |
| action_type | enum | 'user_create', 'user_update', 'user_suspend', 'user_delete', 'question_create', 'question_update', 'question_delete', 'answer_verify', 'answer_reject', 'feedback_review', 'correction_approve', 'correction_reject', 'system_config', 'other' |
| target_type | text | Target type |
| target_id | uuid | Target ID |
| previous_data | json | State before |
| new_data | json | State after |
| action_data | json | Action metadata |
| reason | text | Action reason |
| notes | text | Notes |
| ip_address | text | Client IP |
| user_agent | text | Browser user agent |
| created_at | timestamptz | Creation timestamp |

### audit_logs
System audit trail.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| actor_id | uuid | Actor ID |
| actor_type | text | 'user', 'admin', 'system', 'api' |
| action | text | Action performed |
| resource_type | text | Resource type |
| resource_id | uuid | Resource ID |
| previous_value | json | Previous value |
| new_value | json | New value |
| metadata | json | Additional data |
| ip_address | text | Client IP |
| user_agent | text | Browser user agent |
| session_id | text | Session ID |
| created_at | timestamptz | Creation timestamp |

### feedback_submissions
User feedback.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| submitted_by | uuid | Foreign key to users |
| type | enum | 'bug_report', 'content_error', 'suggestion', 'complaint', 'compliment', 'other' |
| subject | text | Feedback subject |
| description | text | Description |
| related_question_id | uuid | Related question |
| related_answer_key_id | uuid | Related answer key |
| page_url | text | Page URL |
| user_agent | text | Browser user agent |
| attachments | json | File attachments |
| status | enum | 'pending', 'reviewed', 'resolved', 'dismissed' |
| reviewed_by | uuid | Reviewer ID |
| reviewed_at | timestamptz | Review timestamp |
| review_notes | text | Review notes |
| resolved_at | timestamptz | Resolution timestamp |
| resolution | text | Resolution |
| created_at | timestamptz | Creation timestamp |
| updated_at | timestamptz | Update timestamp |

### correction_requests
Correction requests.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| requested_by | uuid | Requester ID |
| question_id | uuid | Foreign key to questions |
| answer_key_id | uuid | Foreign key to answer_keys |
| correction_type | text | Type of correction |
| proposed_change | json | Proposed change |
| reason | text | Reason for change |
| evidence | text | Supporting evidence |
| attachments | json | File attachments |
| status | enum | 'pending', 'under_review', 'approved', 'rejected', 'applied' |
| reviewed_by | uuid | Reviewer ID |
| reviewed_at | timestamptz | Review timestamp |
| review_notes | text | Review notes |
| rejection_reason | text | Rejection reason |
| applied_at | timestamptz | Applied timestamp |
| applied_by | uuid | Applier ID |
| applied_change | json | Applied change |
| created_at | timestamptz | Creation timestamp |
| updated_at | timestamptz | Update timestamp |

---

## Source system: importer SQLite (added 2026-11-21, for mapping only)

File: `../jismo-paper-importer/data/jismo.db` (gitignored, no backup known). Inspected read-only via a copy. Row counts on 2026-11-21 are in `project-management/CURRENT_STATUS.md`.

| Table | Key columns | Notes for mapping |
|---|---|---|
| papers | id (text slug), name, level, year, season, source_filename, source_sha256 | Paper identity; `source_sha256` is useful for idempotent import. No rights fields. |
| sections | id, paper_id, section_number, title | Numbering restarts per section. |
| questions | id (`section-01-q001` style), section_id, question_number, source_question_number, question_text, raw_text, choices (JSON), correct_answer, answer_status, source_pages (JSON), image_paths (JSON), extraction statuses, context_id, topic, ... | Stable text IDs; keep as an external reference, not as the PG primary key. |
| question_assets | question_id, asset_path, asset_type, page_number, position, width, height, bbox (JSON), provenance, visual_answer_choice | Files move to object storage. |
| ai_enrichments | question_id, topic, subtopic, difficulty, explanation, hint, tutorial (JSON), common_mistake, goal, key_idea, model, provider, prompt_version, generation_status, ... | 0 rows in SQLite; 42 entries live in `output/question-pack/ai-enrichment.json`. |
| answer_records | question_id (unique), correct_answer, answer_status, source_type, source_reference, reviewed_at | 0 rows. Answer provenance model worth keeping. |
| reviews | question_id + review_type (unique), status, reviewer, reviewed_text, reviewed_choices, answer_history, ai_enrichment_* | 1 row; `review.json` has 5. |
| question_feedback | question_id, issue_type, severity, field, description, suggested_correction, status | 0 rows. |
| question_corrections | question_id, feedback_issue_id, correction_type, field, original/corrected value, status, applied_at | 0 rows. |
| audit_events | question_id, event_type, actor_type, actor_id, timestamp, metadata (JSON) | 1 row. |

## Importer to PostgreSQL mapping (T-204, 2026-11-21)

Documentation only. No bridge exists, and per ADR 0001 the importer is not being worked on; this records how its output would map when a bridge is approved. The mapping reads the importer's Question Pack (`output/question-pack/`) or a **copy** of `data/jismo.db`, never the live file.

| Importer (SQLite / pack) | PostgreSQL | Notes |
|---|---|---|
| `papers.id` | `source_papers.importer_paper_id` (unique) | Idempotency key |
| `papers.name`, `level`, `year`, `season`, `source_sha256` | `source_papers.title`, subject + `grade_level_id` (from level), `year`, `season` (lower-cased enum), `pdf_sha256` | Level strings must be mapped to subject and grade codes |
| (none) | `content_rights_grants` | Created by an admin. Default: no grant, so content stays internal (ADR 0002) |
| `sections.section_number` | `questions.source_section_number` | |
| `questions.id` (`section-01-q001`) | `questions.importer_question_id` | Unique per source paper |
| `questions.source_question_number` | `questions.source_question_number` | Restarts per section |
| `questions.question_text` (or reviewed text) | `question_translations` (`locale` = paper edition, `stem_md`, `origin` = `imported`) | Prefer human-reviewed text from `reviews.reviewed_text` |
| `questions.choices` JSON `[{key, text}]` | `question_choices` (`label`, `text` = `{ en: ... }`) | Picture choices: `image_asset_id` from `question_assets.visual_answer_choice` |
| `questions.context_id` | `question_contexts` + translations | |
| `question_assets` (`asset_path`, `asset_type`, `width`, `height`, `bbox`) | object storage key + `question_assets` | Upload files; bbox and provenance stay in the importer |
| `answer_records` (`correct_answer`, `answer_status`, `source_type`, `source_reference`) | `answer_keys.correct_choice_labels` + `answer_verification` (`state`, `provenance_source`, `provenance_reference`) | `unknown` stays unknown; never infer an answer |
| `ai_enrichments` / `ai-enrichment.json` (`hint`, `explanation`, `tutorial`, `topic`, `difficulty`) | `question_learning_content` (`origin` = `ai_assisted`, `review_status` = `draft` unless approved in the importer), `question_topics`, `questions.difficulty` | Difficulty `UNKNOWN` maps to null |
| `reviews.status` | `questions.publication_status` = `draft` or `in_review` | Never `published` on import; publishing is an admin action |
| `question_feedback`, `question_corrections`, `audit_events` | not migrated | Importer-internal workflow history |
