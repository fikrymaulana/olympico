# JISMO Learning Platform - Product Specification

> **Status note (added 2026-11-21, recovery session).** The body of this document was written by a previous agent on 2026-11-21 before the product owner confirmed the baseline below. A spec review (`.agents/tasks/design-review.md`) returned CHANGES_REQUESTED with 15 findings that were never addressed. **Where the body conflicts with the confirmed baseline, the confirmed baseline wins.** Almost nothing in this document is implemented; see `project-management/CURRENT_STATUS.md`. The expansion of "JISMO" given below is UNVERIFIED. Later decisions supersede parts of the body: Redis is removed in favour of PostgreSQL (ADR 0004) and passwords use argon2id, not bcrypt (ADR 0003); see `docs/DECISIONS/`.

## Confirmed Requirements Baseline (product owner, 2026-11-21)

- Public registration (parents).
- Parent creates an account and invites children by email.
- Child accepts the invitation and creates their own password.
- Children cannot register independently.
- Primary 1 to 6.
- Mathematics and Science.
- Practice modes: random, topic, year, subject, weak-question, and mock-exam practice.
- Quiz lengths: 5, 10, 20, and 30.
- Configurable immediate or end-of-session feedback.
- Hints, explanations, and step-by-step tutorials in practice.
- Difficulty: Easy, Medium, Hard, and adaptive.
- Original-paper and custom mock exams.
- Configurable exam timer and pause rules.
- Configurable exam-review modes.
- Weak-question practice and spaced repetition.
- Parent dashboard with learning analytics.
- Shared question bank managed by platform administrators.
- Self-hosted application, authentication, PostgreSQL, and object storage.
- English initially, with future multilingual support.
- Payment-ready architecture without initial payment integration.
- Indonesia-first privacy and legal considerations.
- No original PDF access for students.
- Public content requires appropriate publication rights and administrative approval.
- Preserve the existing importer and SQLite data.
- Do not let the old SQLite schema dictate the new PostgreSQL design.

### Known conflicts between this baseline and the body below

| Body says | Baseline says | Where |
|---|---|---|
| "Multi-language: Indonesian and English only (no extensibility framework)" | English first, future multilingual support (needs an extensible model) | 7.1 item 6 |
| "Payment Processing: No subscription or payment features" | Payment-ready architecture, no integration yet | 7.1 item 9 |
| Practice modes `random`, `topic`, `adaptive`, `weak` | Also year, subject, and mock-exam practice | US-1.4.x, 2.4 |
| Difficulty includes `challenge` (schema) | Easy, Medium, Hard, adaptive | schema `difficulty_level` |
| Hints only mentioned in passing; no tutorials | Hints, explanations, step-by-step tutorials | US-1.4.x |
| No publication-rights model | Rights plus admin approval required for public content | 1.3, 1.8 |
| Custom mock exams created by admins only | "Original-paper and custom mock exams" (who creates custom exams is not specified; to confirm) | US-1.5.2 |
| "COPRA" | COPPA (typo) | 6.1 |


## Reconciliation (2026-11-21, T-201 and T-202)

This section is authoritative over the body below. It records how each conflict and each finding from `.agents/tasks/design-review.md` was resolved. Labels:
- **Decided (owner)**: confirmed by the product owner.
- **Implemented in schema**: reflected in `src/lib/db/schema/` and `drizzle/0000_initial_schema.sql` (verified by applying it to Postgres in PGlite).
- **Proposed default (agent)**: a working default so engineering can proceed; **not confirmed by the owner**. Change it freely; it is isolated to one service each.

### R1. Conflicts with the confirmed baseline

| Topic | Resolution | Status |
|---|---|---|
| Languages | English UI and content first. Locales table plus per-locale translation rows for stems and learning content; `LocalizedText` jsonb for short labels. Adding a language is data, not a migration. Body 7.1 item 6 is superseded. | Decided (owner); implemented in schema |
| Payments | No payment provider. Families have entitlements to plans (`free` for everyone today); features check entitlements, never payment state. Body 7.1 item 9 is superseded. | Decided (owner); implemented in schema |
| Practice modes | `random`, `topic`, `year`, `subject`, `weak`. Mock exams are a separate engine (original-paper and custom). | Decided (owner); implemented in schema |
| Quiz lengths | 5, 10, 20, 30, enforced by a database CHECK constraint. | Decided (owner); implemented in schema |
| Feedback | Per session: `immediate` or `end_of_session`. | Decided (owner); implemented in schema |
| Difficulty | Question level `easy`/`medium`/`hard`; session mode `easy`/`medium`/`hard`/`adaptive`. The old `challenge` level is removed. | Decided (owner); implemented in schema |
| Hints, explanations, tutorials | `question_learning_content` rows per question, locale and kind (`hint`, `explanation`, `tutorial_step`), each reviewed before students see it. Usage is recorded per practice item. | Decided (owner); implemented in schema |
| Exams | `exam_kind` original_paper or custom; timer `countdown`/`untimed`; pause policy `not_allowed`/`limited`/`unlimited` with limits; review mode `score_only`/`answers`/`answers_and_explanations`. Who may create custom exams is still open (admins at minimum). | Decided (owner); custom exams are admin-only in the initial release (ADR 0010); implemented in schema |
| Content rights | `source_papers` + `content_rights_grants` (scope `internal_review`/`enrolled_students`/`public`) + question `publication_status`. Student-visible = published AND rights scope allows. All JISMO content is internal-only for now (ADR 0002). | Decided (owner); implemented in schema |
| Original PDFs | PDF location lives only on `source_papers` (admin-only); removed from `questions`. | Decided (owner); implemented in schema |
| Child accounts | Students exist only through an accepted invitation: `student_profiles.invitation_id` is NOT NULL and unique. No student self-registration endpoint. | Decided (owner); implemented in schema |
| Subjects by grade | Mathematics P1 to P6, Science P2 to P6, stored in `subject_grade_availability` (ADR 0005). | Decided (owner); implemented in schema and seed |
| Redis, bcrypt | Removed; PostgreSQL and argon2id (ADR 0003, 0004). | Decided (owner) |

### R2. Design-review findings

| # | Finding | Resolution | Status |
|---|---|---|---|
| 1 | Consent form version missing | `parental_consent.consent_form_version` NOT NULL | Implemented in schema |
| 2 | Adaptive algorithm unspecified | Rule-based, configurable (`docs/LEARNING_ALGORITHMS.md` section 1) | Decided (owner), ADR 0008 |
| 3 | SM-2 parameters unspecified | SM-2-inspired, configurable (`docs/LEARNING_ALGORITHMS.md` section 2) | Decided (owner), ADR 0008 |
| 4 | Question types mismatch | Types are `single_choice`, `multiple_select`, `numeric`, `short_text`. Picture choices are `single_choice` with `question_choices.image_asset_id`. True/false is a two-option `single_choice`. Matching and click-on-image are not supported in v1. | Implemented in schema; v1 scope is a proposed default (agent) |
| 5 | No age verification | Do not collect date of birth. Under UU PDP, a child is anyone under 18, so every pupil (P1 to P6) needs parental consent regardless of exact age; DOB adds data without changing the rule. The parent attests to being the parent or guardian. | Decided (owner): no DOB in the initial release, ADR 0009 |
| 6 | Mastery formula undefined | Provisional, configurable, not presented as validated (`docs/LEARNING_ALGORITHMS.md` section 3) | Decided (owner), ADR 0008 |
| 7 | Timer on disconnect | Server time is authoritative: `deadline = started_at + duration + paused time`. The clock keeps running during a disconnect (it is not a pause). On reconnect the server sends remaining seconds. Answers saved before the deadline count. Pauses only through the pause control, within the exam's pause policy. | Proposed default (agent) |
| 8 | Consent revocation flow | Only the parent who consented (or an admin acting on a written request) revokes. Confirmation step with password re-entry. Child account deactivated immediately; in-progress sessions marked `abandoned`. Personal data deleted after a 30-day grace period unless the parent restores consent; parent receives a confirmation email. | Decided (owner): documented lifecycle in `docs/SECURITY_AND_PRIVACY.md` 2a, ADR 0009; **pending Indonesian legal review** |
| 9 | Answer keys via other channels | Rule extended to server actions, RSC props, route handlers, error messages and logs (`docs/API_SPECIFICATION.md`). Add an automated test that renders student views and asserts no answer-key fields are serialised. | Decided rule; test not written yet |
| 10 | Family invite code | Removed from US-1.2.1. Each invitation has its own single-use token, stored only as a hash (`child_invitations.token_hash`). | Implemented in schema |
| 11 | Random practice difficulty distribution | Fixed difficulty modes draw only that level. Adaptive mode follows R3.1. If a level has too few published questions, fill from the nearest level and tell the student. | Proposed default (agent) |
| 12 | Session expiry | Practice sessions expire after 24 hours without activity (configurable); answered items are kept and count toward progress. Exam sessions close at the deadline (finding 7). | Decided (owner), ADR 0008 |
| 13 | Error code convention | `DOMAIN_ERROR_TYPE`, upper snake case, e.g. `AUTH_INVALID_CREDENTIALS`, `PRACTICE_SESSION_EXPIRED`. | Proposed default (agent) |
| 14 | CSP for object storage | Question images are served through an app route on the same origin (which checks publication and rights before streaming from storage), so the CSP stays `img-src 'self'`. | Proposed default (agent) |
| 15 | COPRA typo | Fixed to COPPA in 6.1. | Done |

### R3. Algorithms (decided approach, provisional values)

> 2026-11-21: the owner approved rule-based adaptive difficulty, SM-2-inspired scheduling and a provisional mastery formula, all configurable (ADR 0008). The current rules and values are maintained in `docs/LEARNING_ALGORITHMS.md` and `src/lib/learning/config.ts`; the text below is the original proposal, kept for history.

**R3.1 Adaptive difficulty.** Per student, subject and grade, keep a current level (`easy`, `medium`, `hard`), starting at `medium`. After each answer in an adaptive session: 3 correct in a row at this level moves up one level; 2 wrong in a row moves down one level; the streak resets on a level change. The next question is drawn at random from published questions at the current level that the student has not seen in the last 30 days, preferring questions due for spaced review. Stored in `difficulty_adjustments`.

**R3.2 Spaced repetition (SM-2).** Quality: correct with no hint = 5; correct after a hint or the tutorial = 4; correct after a wrong attempt = 3; wrong = 2; skipped = 0. Ease factor starts at 2.5, floor 1.3, updated with the standard SM-2 formula. Quality < 3 resets repetitions and sets the interval to 1 day. Otherwise intervals are 1 day, then 6 days, then `round(previous_interval * ease_factor)`. A question is "weak" while its last quality was below 3 or it is due for review; weak-question practice draws from these. Stored in `spaced_repetition_schedules`.

**R3.3 Mastery.** Per student and topic, over the last 20 attempts: `mastery = 100 * (0.6 * accuracy + 0.25 * difficulty_score + 0.15 * independence)` where accuracy = correct / attempts; difficulty_score = mean of easy 0.33, medium 0.67, hard 1.0 over correct answers; independence = share of correct answers given without hints. Fewer than 5 attempts: no mastery shown ("Not enough practice yet"). Levels: novice < 20, beginner < 35, developing < 50, proficient < 70, advanced < 85, expert >= 85. Speed is deliberately excluded, so slower readers are not penalised.

---

## Executive Summary

JISMO Learning Platform is a comprehensive, self-hosted web application for Mathematics and Science learning using JISMO (Jakarta International School Mathematics Olympiad) past-paper questions. The platform serves three primary user groups: students (primary school children under 13), parents (family managers), and administrators (content and platform managers).

This document specifies the technical design, user stories, API contracts, component architecture, security requirements, and privacy compliance measures for the platform.

---

## Table of Contents

1. [User Stories & Acceptance Criteria](#1-user-stories--acceptance-criteria)
2. [API Endpoint Specifications](#2-api-endpoint-specifications)
3. [Component Architecture](#3-component-architecture)
4. [Data Flow Diagrams](#4-data-flow-diagrams)
5. [Security Architecture](#5-security-architecture)
6. [Privacy Compliance](#6-privacy-compliance)
7. [Out of Scope](#7-out-of-scope)

---

## 1. User Stories & Acceptance Criteria

### 1.1 Authentication & User Management

#### US-1.1.1: Parent Registration
**As a** parent, **I want to** register an account with email verification **so that** I can securely access the platform.

**Acceptance Criteria:**
1. Parent can submit registration form with email, password, first name, and last name
2. System sends verification email within 60 seconds of registration
3. Verification link expires after 24 hours
4. Account remains inactive until email is verified
5. Password must meet complexity requirements (minimum 8 characters, at least one uppercase, one lowercase, one number)
6. System displays clear error messages for duplicate email addresses
7. On verification, user is redirected to login page with success message
8. Rate limiting: maximum 5 registration attempts per IP per hour

#### US-1.1.2: User Login
**As a** user (parent/student/admin), **I want to** log in securely **so that** I can access my role-specific features.

**Acceptance Criteria:**
1. Login requires email and password
2. System validates credentials against stored hash (bcrypt)
3. On success, system creates session with HTTP-only secure cookie
4. Session expires after 7 days of inactivity
5. Failed login attempts are rate-limited (5 per minute per email)
6. System logs last login timestamp
7. User is redirected to role-appropriate dashboard
8. "Remember me" option extends session to 30 days

#### US-1.1.3: Password Reset
**As a** user, **I want to** reset my password via email **so that** I can regain access if I forget my credentials.

**Acceptance Criteria:**
1. User can request password reset via email
2. Reset token expires after 1 hour
3. Maximum 3 reset requests per email per hour
4. New password must differ from previous password
5. Password complexity rules apply
6. All existing sessions are invalidated on password change
7. User receives email confirmation of password change

---

### 1.2 Family Management

#### US-1.2.1: Family Creation
**As a** parent, **I want to** create a family group **so that** I can manage my children's accounts.

**Acceptance Criteria:**
1. Parent can create family with a name (minimum 3 characters)
2. Creator automatically becomes family admin
3. ~~Family has unique invite code for child invitations~~ Superseded 2026-11-21: each invitation has its own single-use token (see Reconciliation R2 #10)
4. System displays family dashboard with empty children list
5. Parent can edit family name
6. Family creation is logged in audit trail

#### US-1.2.2: Child Invitation
**As a** parent, **I want to** invite my child to join the family **so that** they can have their own learning account.

**Acceptance Criteria:**
1. Parent enters child's email, first name, and last name
2. System sends invitation email to child
3. Invitation token is unique and expires after 7 days
4. Child receives link to complete registration
5. If child account exists, invitation prompts for family join confirmation
6. Parent can view pending invitations
7. Parent can cancel pending invitations
8. System enforces maximum 10 pending invitations per family

#### US-1.2.3: Child Account Creation
**As a** child, **I want to** create my account from an invitation **so that** I can start learning.

**Acceptance Criteria:**
1. Child clicks invitation link and is presented with registration form
2. Email is pre-filled and non-editable
3. Child sets their own password and display name
4. For children under 13, parental consent form is displayed
5. Account is linked to family immediately upon registration
6. Child can only access features appropriate to their role
7. Child cannot view answer keys during practice

#### US-1.2.4: Parental Consent
**As a** parent, **I want to** provide consent for my child's data collection **so that** the platform complies with privacy regulations.

**Acceptance Criteria:**
1. Consent form displays clear explanation of data collection
2. Parent must explicitly check consent checkbox
3. Consent record includes: parent ID, child ID, timestamp, IP address
4. Child account is activated only after consent is granted
5. Consent can be revoked, which deactivates child account
6. Consent records are immutable and audit-logged
7. Multiple consent types: data collection, learning analytics, progress reports

---

### 1.3 Question Bank Management

#### US-1.3.1: Question Creation
**As an** admin, **I want to** create questions with multiple types **so that** students have content to practice.

**Acceptance Criteria:**
1. Admin can create question types: single choice, multiple select, true/false, numeric, fill-blank, matching, visual
2. Each question has stable UUID that never changes
3. Question references subject, grade level, paper year, season, code, and question number
4. System validates uniqueness of (subject, grade, year, season, code, question_number) combination
5. Question can have associated images/assets stored in MinIO
6. Multiple choice questions require 2-6 choices
7. Question can have multiple associated topics with relevance scores

#### US-1.3.2: Answer Key Management
**As an** admin, **I want to** manage answer keys separately from questions **so that** answers are protected from students.

**Acceptance Criteria:**
1. Answer keys stored in separate table from questions
2. Students cannot access answer keys via any API endpoint
3. Answer verification has states: unknown, suggested, imported, under_review, verified, rejected
4. Answer provenance is tracked (source, confidence score, verifier)
5. Admin can edit verified answers (creates new version)
6. Answer changes are logged with reason and editor
7. Explanation text can be added/edited independently

#### US-1.3.3: Question Eligibility
**As an** admin, **I want to** control which questions are eligible for practice **so that** unverified content is not shown.

**Acceptance Criteria:**
1. Question eligibility requires: approved content + verified answer + publication approval + content rights
2. System automatically calculates eligibility based on criteria
3. Admin can manually override eligibility
4. Eligibility changes are logged with reason
5. Students only see eligible questions in practice
6. Admin dashboard shows eligibility status breakdown

#### US-1.3.4: Question Versioning
**As an** admin, **I want to** track question changes **so that** I can review history and revert if needed.

**Acceptance Criteria:**
1. Every question change creates a new version
2. Version includes: content snapshot, changed_by, change_reason, timestamp
3. Admin can view all versions of a question
4. Admin can compare versions side-by-side
5. Current version is tracked in question record
6. Version history is immutable

---

### 1.4 Practice Engine

#### US-1.4.1: Random Practice
**As a** student, **I want to** practice random questions **so that** I can test my overall knowledge.

**Acceptance Criteria:**
1. Student selects subject and session length (5, 10, 20, 30 questions)
2. System randomly selects eligible questions from selected subject
3. Questions are selected with appropriate difficulty distribution
4. Session timer is optional (student can choose untimed)
5. Student can navigate between questions
6. Student can flag questions for review
7. Progress is auto-saved every 30 seconds
8. Session can be resumed if browser closes

#### US-1.4.2: Topic Practice
**As a** student, **I want to** practice specific topics **so that** I can focus on areas I need to improve.

**Acceptance Criteria:**
1. Student selects subject and views available topics
2. Student can select single or multiple topics
3. System shows question count available per topic
4. Questions are selected proportionally from selected topics
5. Student can set difficulty preference
6. Topic mastery is updated after each question
7. System recommends topics based on weak areas

#### US-1.4.3: Adaptive Practice
**As a** student, **I want to** practice questions at my skill level **so that** I learn efficiently.

**Acceptance Criteria:**
1. System calculates current difficulty based on recent performance
2. Questions are selected at appropriate difficulty level
3. Difficulty adjusts dynamically: 3 correct answers → increase difficulty, 2 wrong → decrease
4. System maintains streak counters for adjustment
5. Student can see current difficulty level indicator
6. Adaptive algorithm parameters are documented and deterministic
7. Adjustment history is tracked per student per subject

#### US-1.4.4: Weak Question Practice
**As a** student, **I want to** retry questions I got wrong **so that** I can learn from my mistakes.

**Acceptance Criteria:**
1. Student can view list of previously incorrect questions
2. Questions are grouped by topic with error count
3. Student can select subset to retry
4. System shows hint if previously viewed
5. Correct answer explanation is available after answering
6. Retry history is tracked separately from original attempt

#### US-1.4.5: Practice Feedback
**As a** student, **I want to** receive immediate feedback **so that** I can learn while practicing.

**Acceptance Criteria:**
1. Student can choose immediate feedback or end-of-session review
2. Immediate feedback shows correct/incorrect indicator
3. Explanation is shown after answering (optional, student-controlled)
4. Student can rate question quality (1-5 stars)
5. Student can report question errors
6. Feedback updates mastery score in real-time

---

### 1.5 Mock Exam Engine

#### US-1.5.1: Original Paper Exam
**As a** student, **I want to** take a mock exam that mirrors the original JISMO paper **so that** I can experience the real exam format.

**Acceptance Criteria:**
1. Exam preserves original paper structure: sections, question order, numbering
2. Timer matches original exam duration (server-authoritative)
3. Student can view instructions at any time
4. Student cannot skip ahead between sections
5. Question navigation mirrors original paper
6. Auto-submit when timer expires
7. Score is calculated using original marking scheme

#### US-1.5.2: Custom Mock Exam
**As an** admin, **I want to** create custom mock exams **so that** students can practice specific combinations.

**Acceptance Criteria:**
1. Admin selects questions from question bank
2. Admin defines sections, duration, and total points
3. Admin can set passing score threshold
4. Admin can add custom instructions
5. Exam can be published to specific grade levels or made public
6. Access code can be required for private exams
7. Exam status: draft, published, archived

#### US-1.5.3: Exam Timer
**As a** student, **I want to** see accurate time remaining **so that** I can pace myself.

**Acceptance Criteria:**
1. Timer is server-authoritative (not client-side)
2. Timer syncs with server every 60 seconds
3. Timer pauses when exam is paused (if pause allowed)
4. Warning displayed at 10 minutes remaining
5. Warning displayed at 5 minutes remaining
6. Final warning at 1 minute
7. Timer display updates every second
8. Client disconnection does not lose time

#### US-1.5.4: Exam Pause Rules
**As a** student, **I want to** pause my exam if allowed **so that** I can take breaks.

**Acceptance Criteria:**
1. Pause allowed only if configured in exam settings
2. Maximum pause duration configurable (default 10 minutes total)
3. Pause count limited (default 3 pauses per exam)
4. Timer stops during pause
5. Student must confirm to resume
6. Pause timestamp logged
7. Admin can view pause history

#### US-1.5.5: Exam Review
**As a** student, **I want to** review my completed exam **so that** I can understand my mistakes.

**Acceptance Criteria:**
1. Review style configurable: full review OR question-by-question
2. Full review shows all questions with answers and correct answers
3. Question-by-question review navigates one at a time
4. Student can see their answer, correct answer, and explanation
5. Student can filter by: correct, incorrect, skipped
6. Review link is available for 30 days after exam completion
7. Student can download PDF summary

---

### 1.6 Adaptive Learning & Spaced Repetition

#### US-1.6.1: Mastery Tracking
**As a** student, **I want to** see my mastery level per topic **so that** I know my strengths and weaknesses.

**Acceptance Criteria:**
1. Mastery levels: novice (0-20%), beginner (20-40%), developing (40-60%), proficient (60-80%), advanced (80-95%), expert (95-100%)
2. Mastery score calculated from: accuracy, time spent, question difficulty
3. Mastery updates after each question attempt
4. Student can view mastery by subject, by topic
5. Progress from previous level is shown
6. Mastery confidence score indicates reliability of estimate

#### US-1.6.2: Spaced Repetition
**As a** student, **I want to** be reminded to review questions I'm likely to forget **so that** I retain knowledge.

**Acceptance Criteria:**
1. SM-2 algorithm determines review schedule
2. Parameters: ease factor, interval, repetitions tracked per question per user
3. Correct answer: interval increases, ease factor improves
4. Incorrect answer: interval resets, ease factor decreases
5. System suggests questions due for review on dashboard
6. Review suggestions shown with priority ordering
7. Algorithm parameters are documented and deterministic

#### US-1.6.3: Learning Path Recommendations
**As a** student, **I want to** receive personalized recommendations **so that** I know what to study next.

**Acceptance Criteria:**
1. Recommendations generated based on: weak topics, spaced repetition due, difficulty level
2. Recommendation types: practice_topic, review_weak_area, take_mock_exam, spaced_review, new_topic
3. Each recommendation has priority score and relevance score
4. Top 5 recommendations shown on dashboard
5. Student can dismiss recommendations
6. Completed recommendations are tracked
7. Recommendations expire after 7 days if not acted upon

---

### 1.7 Parent Dashboard

#### US-1.7.1: Child Progress Overview
**As a** parent, **I want to** view my children's learning progress **so that** I can support their education.

**Acceptance Criteria:**
1. Parent sees list of all children in family
2. Each child shows: total study time, questions answered, accuracy, last activity
3. Parent can click child to see detailed progress
4. Data is read-only (parent cannot modify answers)
5. Real-time updates when child is actively learning
6. Historical data available for date range selection

#### US-1.7.2: Child Topic Analysis
**As a** parent, **I want to** see my child's strengths and weaknesses by topic **so that** I can provide targeted help.

**Acceptance Criteria:**
1. Topic breakdown shows mastery level per topic
2. Visual indicators for weak areas (below 60%)
3. Trend indicator (improving, stable, declining)
4. Comparison to grade-level average (anonymized)
5. Parent can click topic to see specific questions missed
6. Export to PDF option

#### US-1.7.3: Study Time Reports
**As a** parent, **I want to** see how much time my child spends learning **so that** I can ensure adequate practice.

**Acceptance Criteria:**
1. Daily, weekly, monthly time summaries
2. Time broken down by subject
3. Comparison to weekly goal (if set)
4. Streak tracking (consecutive study days)
5. Calendar view showing activity days
6. Parent can set study time goals

---

### 1.8 Administration

#### US-1.8.1: Question Verification
**As an** admin, **I want to** verify answer keys **so that** students receive accurate feedback.

**Acceptance Criteria:**
1. Admin sees list of questions pending verification
2. Admin can view question, choices, suggested answer, provenance
3. Admin can approve, reject, or request revision
4. Rejection requires reason
5. Approved answers change verification state to 'verified'
6. Verified by and verified at timestamps recorded
7. Bulk verification available for multiple questions

#### US-1.8.2: AI Enrichment Review
**As an** admin, **I want to** review AI-generated content **so that** I can approve or reject it.

**Acceptance Criteria:**
1. Admin sees AI enrichment requests pending review
2. Request shows: original question, AI suggestion, confidence score, model used
3. Admin can approve, reject, or edit then approve
4. Quality scores captured: accuracy, relevance, clarity (1-5)
5. Approved content is applied to question/answer
6. Rejection requires feedback for AI improvement
7. Review metrics tracked per admin

#### US-1.8.3: User Management
**As an** admin, **I want to** manage user accounts **so that** I can handle issues and maintain security.

**Acceptance Criteria:**
1. Admin can view all users with filtering and search
2. Admin can view user details: profile, family, activity
3. Admin can suspend/activate accounts
4. Suspension requires reason
5. Admin can reset user password (sends reset email)
6. Admin can view user's session history
7. All actions logged in audit trail

#### US-1.8.4: Audit Log Access
**As an** admin, **I want to** access audit logs **so that** I can investigate issues and ensure compliance.

**Acceptance Criteria:**
1. Audit log shows: timestamp, actor, action, resource, changes
2. Admin can filter by: date range, actor, action type, resource type
3. Admin can search by resource ID
4. Log entries are immutable
5. Export to CSV option
6. Retention period configurable (default 90 days)

---

## 2. API Endpoint Specifications

### 2.1 Authentication API

#### POST /api/auth/register
Register a new parent account.

**Request Body:**
```typescript
{
  email: string;          // Valid email, unique
  password: string;       // Min 8 chars, 1 upper, 1 lower, 1 number
  firstName: string;      // 1-100 chars
  lastName: string;       // 1-100 chars
}
```

**Response (201):**
```typescript
{
  message: "Registration successful. Please check your email.";
  userId: string;
}
```

**Errors:**
- 400: Invalid input (details in response)
- 409: Email already registered
- 429: Too many requests (rate limited)

#### POST /api/auth/verify-email
Verify email address.

**Request Body:**
```typescript
{
  token: string;  // Verification token from email
}
```

**Response (200):**
```typescript
{
  message: "Email verified successfully";
  redirect: "/login";
}
```

**Errors:**
- 400: Invalid or expired token

#### POST /api/auth/login
Authenticate user.

**Request Body:**
```typescript
{
  email: string;
  password: string;
  rememberMe?: boolean;  // Extends session to 30 days
}
```

**Response (200):**
```typescript
{
  user: {
    id: string;
    email: string;
    role: "parent" | "student" | "admin";
    firstName: string;
    lastName: string;
    displayName: string | null;
    avatarUrl: string | null;
  };
  session: {
    expiresAt: string;  // ISO 8601
  };
}
```

**Errors:**
- 401: Invalid credentials
- 403: Account not verified or suspended
- 429: Too many attempts

#### POST /api/auth/logout
End current session.

**Response (200):**
```typescript
{
  message: "Logged out successfully";
}
```

#### POST /api/auth/forgot-password
Request password reset.

**Request Body:**
```typescript
{
  email: string;
}
```

**Response (200):**
```typescript
{
  message: "If the email exists, a reset link has been sent";
}
```

#### POST /api/auth/reset-password
Reset password with token.

**Request Body:**
```typescript
{
  token: string;
  newPassword: string;
}
```

**Response (200):**
```typescript
{
  message: "Password reset successfully";
}
```

---

### 2.2 Family API

#### POST /api/families
Create a new family.

**Authorization:** Parent only

**Request Body:**
```typescript
{
  name: string;  // 3-100 characters
}
```

**Response (201):**
```typescript
{
  id: string;
  name: string;
  createdBy: string;
  createdAt: string;
}
```

#### GET /api/families/{familyId}
Get family details.

**Authorization:** Parent of family, Admin

**Response (200):**
```typescript
{
  id: string;
  name: string;
  createdBy: string;
  createdAt: string;
  members: {
    id: string;
    role: "parent" | "child";
    user: {
      id: string;
      firstName: string;
      lastName: string;
      displayName: string | null;
      avatarUrl: string | null;
      isActive: boolean;
    };
    joinedAt: string;
  }[];
  pendingInvitations: {
    id: string;
    childEmail: string;
    childFirstName: string;
    childLastName: string;
    status: "pending" | "accepted" | "rejected" | "expired";
    expiresAt: string;
    createdAt: string;
  }[];
}
```

#### POST /api/families/{familyId}/invitations
Invite a child to family.

**Authorization:** Parent of family

**Request Body:**
```typescript
{
  childEmail: string;
  childFirstName: string;
  childLastName: string;
}
```

**Response (201):**
```typescript
{
  id: string;
  childEmail: string;
  status: "pending";
  expiresAt: string;
}
```

**Errors:**
- 400: Invalid email format
- 409: Child already in family
- 422: Maximum pending invitations reached

#### POST /api/families/invitations/{token}/accept
Accept family invitation (child registration).

**Request Body:**
```typescript
{
  password: string;
  displayName?: string;
  consentGiven: boolean;  // Required for under-13
}
```

**Response (200):**
```typescript
{
  user: {
    id: string;
    email: string;
    role: "student";
    firstName: string;
    lastName: string;
  };
  family: {
    id: string;
    name: string;
  };
}
```

#### POST /api/families/{familyId}/consent
Record parental consent.

**Authorization:** Parent of family

**Request Body:**
```typescript
{
  childId: string;
  consentTypes: ("data_collection" | "learning_analytics" | "progress_reports")[];
}
```

**Response (200):**
```typescript
{
  consents: {
    id: string;
    consentType: string;
    status: "granted";
    grantedAt: string;
  }[];
}
```

---

### 2.3 Question Bank API

#### GET /api/admin/questions
List questions (admin view).

**Authorization:** Admin only

**Query Parameters:**
- `subjectId` (optional): Filter by subject
- `gradeLevelId` (optional): Filter by grade level
- `verificationState` (optional): Filter by state
- `page` (default: 1)
- `limit` (default: 20, max: 100)

**Response (200):**
```typescript
{
  questions: {
    id: string;
    subject: { id: string; code: string; name: string; };
    gradeLevel: { id: string; code: string; name: string; };
    paperYear: number;
    paperSeason: string;
    paperCode: string;
    questionNumber: number;
    questionType: string;
    difficulty: string | null;
    verificationState: string;
    isActive: boolean;
    createdAt: string;
  }[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
```

#### POST /api/admin/questions
Create a new question.

**Authorization:** Admin only

**Request Body:**
```typescript
{
  subjectId: string;
  gradeLevelId: string;
  paperYear: number;
  paperSeason: "Spring" | "Autumn";
  paperCode: string;
  questionNumber: number;
  questionType: "multiple_choice" | "short_answer" | "essay";
  questionText?: string;
  questionTextHtml?: string;
  difficulty?: "easy" | "medium" | "hard" | "challenge";
  points: number;
  choices?: {
    label: string;
    choiceText?: string;
    choiceTextHtml?: string;
    imageUrl?: string;
    sortOrder: number;
  }[];
  topicIds?: string[];
}
```

**Response (201):**
```typescript
{
  id: string;
  subjectId: string;
  gradeLevelId: string;
  // ... all question fields
}
```

#### GET /api/admin/questions/{questionId}
Get question details with answer key.

**Authorization:** Admin only

**Response (200):**
```typescript
{
  question: {
    id: string;
    // ... all question fields
    choices: {
      id: string;
      label: string;
      choiceText: string | null;
      imageUrl: string | null;
    }[];
    assets: {
      id: string;
      assetType: string;
      storageKey: string;
      altText: string | null;
    }[];
  };
  answerKey: {
    id: string;
    correctChoiceLabel: string | null;
    correctAnswerText: string | null;
    explanation: string | null;
    verificationState: string;
    provenanceSource: string | null;
    confidenceScore: number | null;
  } | null;
  versions: {
    id: string;
    versionNumber: number;
    changedBy: string | null;
    changeReason: string | null;
    createdAt: string;
  }[];
}
```

#### PATCH /api/admin/questions/{questionId}
Update question (creates new version).

**Authorization:** Admin only

**Request Body:**
```typescript
{
  questionText?: string;
  questionTextHtml?: string;
  difficulty?: string;
  points?: number;
  changeReason: string;  // Required
}
```

**Response (200):**
```typescript
{
  id: string;
  currentVersionId: string;
  // ... updated fields
}
```

#### POST /api/admin/questions/{questionId}/answer-key
Create or update answer key.

**Authorization:** Admin only

**Request Body:**
```typescript
{
  correctChoiceLabel?: string;
  correctAnswerText?: string;
  explanation?: string;
  explanationHtml?: string;
  provenanceSource: string;
}
```

**Response (200):**
```typescript
{
  id: string;
  questionId: string;
  // ... answer key fields
}
```

#### POST /api/admin/questions/{questionId}/verify
Verify answer key.

**Authorization:** Admin only

**Request Body:**
```typescript
{
  action: "approve" | "reject";
  reviewNotes?: string;
  rejectionReason?: string;  // Required if action is "reject"
}
```

**Response (200):**
```typescript
{
  id: string;
  state: "verified" | "rejected";
  reviewedBy: string;
  reviewedAt: string;
}
```

---

### 2.4 Practice API

#### GET /api/practice/topics
Get available topics for practice.

**Authorization:** Student, Admin

**Query Parameters:**
- `subjectId` (optional)
- `gradeLevelId` (optional)

**Response (200):**
```typescript
{
  topics: {
    id: string;
    code: string;
    name: string;
    parentId: string | null;
    level: number;
    questionCount: number;
    userMastery: {
      masteryLevel: string;
      masteryScore: number;
    } | null;
  }[];
}
```

#### POST /api/practice/sessions
Start a practice session.

**Authorization:** Student

**Request Body:**
```typescript
{
  mode: "random" | "topic" | "adaptive" | "weak";
  subjectId: string;
  gradeLevelId: string;
  questionCount: 5 | 10 | 20 | 30;
  topicIds?: string[];  // For topic mode
  timeLimitMinutes?: number;  // Optional timer
}
```

**Response (201):**
```typescript
{
  session: {
    id: string;
    mode: string;
    status: "in_progress";
    totalQuestions: number;
    startedAt: string;
    expiresAt: string | null;
  };
  questions: {
    id: string;
    order: number;
    question: {
      id: string;
      questionText: string;
      questionTextHtml: string | null;
      questionType: string;
      choices: {
        id: string;
        label: string;
        choiceText: string | null;
        imageUrl: string | null;
      }[];
      assets: {
        id: string;
        assetType: string;
        storageKey: string;
        altText: string | null;
      }[];
    };
    // NO answer key included
  }[];
}
```

#### GET /api/practice/sessions/{sessionId}
Get session state (for resume).

**Authorization:** Student (owner only)

**Response (200):**
```typescript
{
  session: {
    id: string;
    mode: string;
    status: string;
    totalQuestions: number;
    answeredQuestions: number;
    startedAt: string;
    expiresAt: string | null;
  };
  questions: {
    id: string;
    order: number;
    isAnswered: boolean;
    isFlagged: boolean;
    question: {
      // Question data without answer key
    };
    userAnswer?: {
      selectedChoiceId: string | null;
      textAnswer: string | null;
      isCorrect: boolean | null;
    };
  }[];
}
```

#### POST /api/practice/sessions/{sessionId}/answers
Submit answer for a question.

**Authorization:** Student (owner only)

**Request Body:**
```typescript
{
  questionId: string;
  selectedChoiceId?: string;  // For multiple choice
  textAnswer?: string;        // For short answer
  timeSpentSeconds: number;
}
```

**Response (200):**
```typescript
{
  isCorrect: boolean;
  correctAnswer: {
    correctChoiceLabel: string | null;
    correctAnswerText: string | null;
  };
  explanation?: string;  // Only if student enabled explanations
  masteryUpdate: {
    topicId: string;
    previousScore: number;
    newScore: number;
  };
}
```

#### POST /api/practice/sessions/{sessionId}/complete
Complete practice session.

**Authorization:** Student (owner only)

**Response (200):**
```typescript
{
  session: {
    id: string;
    status: "completed";
    completedAt: string;
    totalCorrect: number;
    totalIncorrect: number;
    totalSkipped: number;
    scorePercentage: number;
  };
  summary: {
    strengths: { topicId: string; topicName: string; accuracy: number; }[];
    weaknesses: { topicId: string; topicName: string; accuracy: number; }[];
    recommendations: {
      type: string;
      topicId: string;
      topicName: string;
      reason: string;
    }[];
  };
}
```

---

### 2.5 Mock Exam API

#### GET /api/exams
List available mock exams.

**Authorization:** Student, Admin

**Query Parameters:**
- `subjectId` (optional)
- `gradeLevelId` (optional)
- `status` (optional, admin only): "draft" | "published" | "archived"

**Response (200):**
```typescript
{
  exams: {
    id: string;
    title: string;
    subject: { id: string; code: string; name: string; };
    gradeLevel: { id: string; code: string; name: string; };
    paperYear: number | null;
    totalDurationMinutes: number;
    totalQuestions: number;
    totalPoints: number;
    isPublic: boolean;
    requiresAccessCode: boolean;
    attemptCount: number;  // Number of times student has attempted
    bestScore: number | null;  // Student's best score
  }[];
}
```

#### GET /api/exams/{examId}
Get exam details (without questions).

**Authorization:** Student, Admin

**Response (200):**
```typescript
{
  id: string;
  title: string;
  description: string | null;
  subject: { id: string; code: string; name: string; };
  gradeLevel: { id: string; code: string; name: string; };
  totalDurationMinutes: number;
  totalQuestions: number;
  totalPoints: number;
  passingScore: number | null;
  instructions: string | null;
  instructionsHtml: string | null;
  sections: {
    id: string;
    title: string;
    questionCount: number;
    totalPoints: number;
    durationMinutes: number | null;
  }[];
  requiresAccessCode: boolean;
  pauseAllowed: boolean;
  maxPauseMinutes: number;
  reviewStyle: "full" | "question_by_question";
}
```

#### POST /api/exams/{examId}/sessions
Start exam session.

**Authorization:** Student

**Request Body:**
```typescript
{
  accessCode?: string;  // Required if exam requires it
}
```

**Response (201):**
```typescript
{
  session: {
    id: string;
    status: "in_progress";
    startedAt: string;
    expiresAt: string;
    remainingSeconds: number;
  };
  exam: {
    // Exam details
  };
  sections: {
    id: string;
    title: string;
    sortOrder: number;
    questions: {
      id: string;
      order: number;
      points: number;
      question: {
        // Question without answer key
      };
    }[];
  }[];
}
```

#### GET /api/exams/sessions/{sessionId}
Get session state (for resume).

**Authorization:** Student (owner only)

**Response (200):**
```typescript
{
  session: {
    id: string;
    status: string;
    startedAt: string;
    expiresAt: string;
    remainingSeconds: number;
    currentSectionId: string | null;
    currentQuestionOrder: number | null;
    isPaused: boolean;
    pauseRemainingSeconds: number | null;
  };
  // Questions with user answers (if any)
}
```

#### POST /api/exams/sessions/{sessionId}/answers
Submit exam answer.

**Authorization:** Student (owner only)

**Request Body:**
```typescript
{
  questionId: string;
  selectedChoiceId?: string;
  textAnswer?: string;
  timeSpentSeconds: number;
  isFlagged?: boolean;  // Flag for later review
}
```

**Response (200):**
```typescript
{
  recorded: true;
  isFlagged: boolean;
  // NO correct/incorrect feedback during exam
}
```

#### POST /api/exams/sessions/{sessionId}/pause
Pause exam.

**Authorization:** Student (owner only)

**Response (200):**
```typescript
{
  pausedAt: string;
  pauseRemainingSeconds: number;
}
```

**Errors:**
- 403: Pause not allowed for this exam
- 403: Maximum pause time/duration exceeded

#### POST /api/exams/sessions/{sessionId}/resume
Resume paused exam.

**Authorization:** Student (owner only)

**Response (200):**
```typescript
{
  resumedAt: string;
  remainingSeconds: number;
}
```

#### POST /api/exams/sessions/{sessionId}/complete
Complete exam.

**Authorization:** Student (owner only)

**Response (200):**
```typescript
{
  session: {
    id: string;
    status: "completed";
    completedAt: string;
    totalCorrect: number;
    totalIncorrect: number;
    totalSkipped: number;
    pointsEarned: number;
    totalPoints: number;
    scorePercentage: number;
    passed: boolean | null;
  };
  reviewAvailable: boolean;
  reviewExpiresAt: string;
}
```

#### GET /api/exams/sessions/{sessionId}/review
Review completed exam.

**Authorization:** Student (owner only), within review period

**Response (200):**
```typescript
{
  session: {
    // Session details with score
  };
  questions: {
    id: string;
    order: number;
    points: number;
    question: {
      // Question with answer key
    };
    userAnswer: {
      selectedChoiceId: string | null;
      textAnswer: string | null;
      isCorrect: boolean;
      pointsEarned: number;
    };
    correctAnswer: {
      correctChoiceLabel: string | null;
      correctAnswerText: string | null;
    };
    explanation: string | null;
  }[];
}
```

---

### 2.6 Analytics API

#### GET /api/analytics/summary
Get student's learning summary.

**Authorization:** Student (own), Parent (children), Admin

**Query Parameters:**
- `studentId` (required for parent/admin)
- `startDate` (optional)
- `endDate` (optional)

**Response (200):**
```typescript
{
  totalStudySeconds: number;
  totalSessions: number;
  totalQuestions: number;
  totalCorrect: number;
  accuracy: number;
  streakDays: number;
  bySubject: {
    subjectId: string;
    subjectName: string;
    studySeconds: number;
    questionsAnswered: number;
    accuracy: number;
  }[];
  dailyBreakdown: {
    date: string;
    studySeconds: number;
    questionsAnswered: number;
    accuracy: number;
  }[];
}
```

#### GET /api/analytics/topics
Get topic-level analytics.

**Authorization:** Student (own), Parent (children), Admin

**Query Parameters:**
- `studentId` (required for parent/admin)
- `subjectId` (optional)

**Response (200):**
```typescript
{
  topics: {
    id: string;
    name: string;
    parentId: string | null;
    masteryLevel: string;
    masteryScore: number;
    totalQuestions: number;
    correctAnswers: number;
    accuracy: number;
    trend: "improving" | "stable" | "declining";
    lastAttemptAt: string | null;
  }[];
}
```

#### GET /api/analytics/recommendations
Get personalized recommendations.

**Authorization:** Student

**Response (200):**
```typescript
{
  recommendations: {
    id: string;
    type: "practice_topic" | "review_weak_area" | "take_mock_exam" | "spaced_review" | "new_topic";
    title: string;
    description: string;
    priority: number;
    relevanceScore: number;
    topicId: string | null;
    topicName: string | null;
    reason: string;
    expiresAt: string;
  }[];
}
```

---

### 2.7 Admin API

#### GET /api/admin/users
List users.

**Authorization:** Admin only

**Query Parameters:**
- `role` (optional)
- `status` (optional): "active" | "suspended"
- `search` (optional): email or name
- `page`, `limit`

**Response (200):**
```typescript
{
  users: {
    id: string;
    email: string;
    role: string;
    firstName: string;
    lastName: string;
    isActive: boolean;
    lastLoginAt: string | null;
    createdAt: string;
  }[];
  pagination: { /* ... */ };
}
```

#### POST /api/admin/users/{userId}/suspend
Suspend user account.

**Authorization:** Admin only

**Request Body:**
```typescript
{
  reason: string;
}
```

**Response (200):**
```typescript
{
  id: string;
  isActive: false;
  suspendedAt: string;
  suspendedBy: string;
  reason: string;
}
```

#### GET /api/admin/audit-logs
Query audit logs.

**Authorization:** Admin only

**Query Parameters:**
- `actorId` (optional)
- `action` (optional)
- `resourceType` (optional)
- `resourceId` (optional)
- `startDate`, `endDate` (optional)
- `page`, `limit`

**Response (200):**
```typescript
{
  logs: {
    id: string;
    actorId: string | null;
    actorType: string;
    action: string;
    resourceType: string;
    resourceId: string | null;
    previousValue: any | null;
    newValue: any | null;
    ipAddress: string | null;
    createdAt: string;
  }[];
  pagination: { /* ... */ };
}
```

#### POST /api/admin/ai-enrichment/{requestId}/review
Review AI enrichment request.

**Authorization:** Admin only

**Request Body:**
```typescript
{
  status: "approved" | "rejected" | "needs_revision";
  reviewNotes?: string;
  accuracyScore?: number;  // 1-5
  relevanceScore?: number;
  clarityScore?: number;
}
```

**Response (200):**
```typescript
{
  id: string;
  status: string;
  reviewedBy: string;
  reviewedAt: string;
  isApplied: boolean;
}
```

---

## 3. Component Architecture

### 3.1 Technology Stack

| Layer | Technology | Purpose |
|-------|------------|---------|
| Frontend Framework | Next.js 14 (App Router) | Full-stack React with SSR |
| Language | TypeScript | Type safety |
| UI Components | React 18 | Interactive UI |
| Styling | Tailwind CSS | Utility-first styling |
| State Management | React Query + Zustand | Server state + client state |
| Form Handling | React Hook Form + Zod | Validation and submission |
| Database | PostgreSQL 16 | Primary data store |
| ORM | Drizzle ORM | Type-safe queries |
| Cache | Redis | Session cache, rate limiting |
| Object Storage | MinIO | Question assets |
| Reverse Proxy | Caddy | SSL termination, routing |
| Container | Docker Compose | Deployment orchestration |

### 3.2 Directory Structure

```
src/
├── app/                           # Next.js App Router
│   ├── (auth)/                    # Authentication pages
│   │   ├── login/page.tsx
│   │   ├── register/page.tsx
│   │   ├── verify-email/page.tsx
│   │   └── reset-password/page.tsx
│   ├── (student)/                 # Student application
│   │   ├── dashboard/page.tsx
│   │   ├── practice/
│   │   │   ├── page.tsx          # Topic selection
│   │   │   ├── [sessionId]/page.tsx
│   │   │   └── history/page.tsx
│   │   ├── exams/
│   │   │   ├── page.tsx          # Exam list
│   │   │   ├── [examId]/page.tsx
│   │   │   └── sessions/[sessionId]/page.tsx
│   │   └── progress/page.tsx
│   ├── (parent)/                  # Parent dashboard
│   │   ├── dashboard/page.tsx
│   │   ├── family/
│   │   │   ├── page.tsx
│   │   │   ├── invitations/page.tsx
│   │   │   └── consent/page.tsx
│   │   └── children/
│   │       └── [childId]/page.tsx
│   ├── (admin)/                   # Admin application
│   │   ├── dashboard/page.tsx
│   │   ├── questions/
│   │   │   ├── page.tsx
│   │   │   ├── [questionId]/page.tsx
│   │   │   └── verify/page.tsx
│   │   ├── users/page.tsx
│   │   ├── exams/
│   │   │   ├── page.tsx
│   │   │   └── [examId]/page.tsx
│   │   ├── ai-enrichment/page.tsx
│   │   └── audit-logs/page.tsx
│   ├── api/                       # API routes
│   │   ├── auth/
│   │   ├── families/
│   │   ├── practice/
│   │   ├── exams/
│   │   ├── analytics/
│   │   └── admin/
│   └── layout.tsx
├── components/
│   ├── ui/                        # Base UI components
│   │   ├── button.tsx
│   │   ├── input.tsx
│   │   ├── select.tsx
│   │   ├── dialog.tsx
│   │   ├── card.tsx
│   │   ├── table.tsx
│   │   ├── pagination.tsx
│   │   └── toast.tsx
│   ├── student/
│   │   ├── QuestionCard.tsx
│   │   ├── AnswerInput.tsx
│   │   ├── PracticeTimer.tsx
│   │   ├── TopicSelector.tsx
│   │   ├── MasteryIndicator.tsx
│   │   └── RecommendationCard.tsx
│   ├── parent/
│   │   ├── ChildCard.tsx
│   │   ├── ProgressChart.tsx
│   │   ├── TopicBreakdown.tsx
│   │   └── StudyTimeChart.tsx
│   ├── admin/
│   │   ├── QuestionEditor.tsx
│   │   ├── AnswerKeyEditor.tsx
│   │   ├── VerificationQueue.tsx
│   │   ├── AIEnrichmentReview.tsx
│   │   └── UserManagementTable.tsx
│   └── shared/
│       ├── Header.tsx
│       ├── Sidebar.tsx
│       ├── Footer.tsx
│       └── LoadingSpinner.tsx
├── lib/
│   ├── auth/
│   │   ├── session.ts            # Session management
│   │   ├── passwords.ts          # Password hashing
│   │   └── middleware.ts         # Auth middleware
│   ├── db/
│   │   ├── index.ts              # Drizzle client
│   │   ├── schema/               # Schema definitions
│   │   └── migrations/           # Migration files
│   ├── services/
│   │   ├── question-bank.ts
│   │   ├── practice-engine.ts
│   │   ├── exam-engine.ts
│   │   ├── adaptive-learning.ts
│   │   └── analytics.ts
│   ├── storage/
│   │   └── minio.ts              # MinIO client
│   ├── redis/
│   │   └── client.ts             # Redis client
│   └── utils/
│       ├── validation.ts
│       └── errors.ts
└── types/
    └── index.ts                  # Shared TypeScript types
```

### 3.3 Key Component Specifications

#### QuestionCard (Student)
Renders a question with appropriate input type.

**Props:**
```typescript
interface QuestionCardProps {
  question: Question;
  userAnswer?: UserAnswer;
  showCorrectAnswer?: boolean;
  explanation?: string;
  onAnswer: (answer: Answer) => void;
  onFlag?: () => void;
  disabled?: boolean;
}
```

**Behavior:**
- Renders question text with HTML formatting
- Displays images/diagrams from MinIO with signed URLs
- Shows appropriate input based on question type:
  - Single choice: Radio buttons
  - Multiple select: Checkboxes
  - True/false: Two buttons
  - Numeric: Number input with validation
  - Fill-blank: Text input(s)
  - Matching: Drag-and-drop or dropdown pairs
  - Visual: Click-to-select on image
- Shows explanation only after answering (if enabled)
- Displays correct answer in review mode
- Accessible: ARIA labels, keyboard navigation

#### PracticeTimer (Student)
Displays and tracks session time.

**Props:**
```typescript
interface PracticeTimerProps {
  sessionId: string;
  timeLimitMinutes?: number;
  startedAt: string;
  onExpire: () => void;
  onWarning?: (minutesRemaining: number) => void;
}
```

**Behavior:**
- Client-side countdown synced with server
- Visual warnings at 10, 5, 1 minute marks
- Auto-submit on expiry
- Persists remaining time to local storage for resume

#### VerificationQueue (Admin)
Displays questions pending verification.

**Props:**
```typescript
interface VerificationQueueProps {
  questions: Question[];
  onApprove: (questionId: string, notes?: string) => void;
  onReject: (questionId: string, reason: string) => void;
  onRequestRevision: (questionId: string, notes: string) => void;
}
```

**Behavior:**
- Paginated list of pending questions
- Side-by-side view of question and suggested answer
- Provenance display (AI model, confidence, source)
- Quick approve/reject actions
- Bulk selection for batch operations

#### ChildProgressChart (Parent)
Visualizes child's learning progress.

**Props:**
```typescript
interface ChildProgressChartProps {
  childId: string;
  dateRange: { start: Date; end: Date };
  metric: "study_time" | "questions" | "accuracy" | "mastery";
}
```

**Behavior:**
- Interactive chart with date range selector
- Multiple metric views
- Comparison to previous period
- Topic-level drill-down
- Export to PDF/image

---

## 4. Data Flow Diagrams

### 4.1 Authentication Flow

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Browser   │     │  Next.js    │     │ PostgreSQL  │     │    Email    │
│             │     │   Server    │     │  Database   │     │   Service   │
└──────┬──────┘     └──────┬──────┘     └──────┬──────┘     └──────┬──────┘
       │                   │                   │                   │
       │ POST /register    │                   │                   │
       │──────────────────>│                   │                   │
       │                   │ INSERT user       │                   │
       │                   │ (unverified)      │                   │
       │                   │──────────────────>│                   │
       │                   │                   │                   │
       │                   │ INSERT token      │                   │
       │                   │──────────────────>│                   │
       │                   │                   │                   │
       │                   │ Send email        │                   │
       │                   │───────────────────────────────────────>│
       │ 201 Created       │                   │                   │
       │<──────────────────│                   │                   │
       │                   │                   │                   │
       │ Click verify link │                   │                   │
       │──────────────────>│                   │                   │
       │                   │ Validate token    │                   │
       │                   │──────────────────>│                   │
       │                   │ Token valid       │                   │
       │                   │<──────────────────│                   │
       │                   │ UPDATE user       │                   │
       │                   │ SET verified      │                   │
       │                   │──────────────────>│                   │
       │                   │ DELETE token      │                   │
       │                   │──────────────────>│                   │
       │ Redirect to login │                   │                   │
       │<──────────────────│                   │                   │
       │                   │                   │                   │
```

### 4.2 Practice Session Flow

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Student   │     │  Practice   │     │ PostgreSQL  │     │    Redis    │
│   Browser   │     │   Engine    │     │  Database   │     │   (Cache)   │
└──────┬──────┘     └──────┬──────┘     └──────┬──────┘     └──────┬──────┘
       │                   │                   │                   │
       │ POST /practice/   │                   │                   │
       │ sessions          │                   │                   │
       │ (mode, subject,   │                   │                   │
       │  count, topics)   │                   │                   │
       │──────────────────>│                   │                   │
       │                   │ SELECT eligible   │                   │
       │                   │ questions         │                   │
       │                   │──────────────────>│                   │
       │                   │ Questions         │                   │
       │                   │<──────────────────│                   │
       │                   │                   │                   │
       │                   │ Apply adaptive    │                   │
       │                   │ algorithm         │                   │
       │                   │ (difficulty adj)  │                   │
       │                   │                   │                   │
       │                   │ INSERT session    │                   │
       │                   │ + attempts        │                   │
       │                   │──────────────────>│                   │
       │                   │                   │                   │
       │                   │ Cache session     │                   │
       │                   │ state             │                   │
       │                   │───────────────────────────────────────>│
       │                   │                   │                   │
       │ Session +         │                   │                   │
       │ questions         │                   │                   │
       │ (no answers)      │                   │                   │
       │<──────────────────│                   │                   │
       │                   │                   │                   │
       │ POST answer       │                   │                   │
       │ (questionId,      │                   │                   │
       │  choice, time)    │                   │                   │
       │──────────────────>│                   │                   │
       │                   │ Validate session  │                   │
       │                   │<──────────────────────────────────────│
       │                   │                   │                   │
       │                   │ SELECT answer key │                   │
       │                   │──────────────────>│                   │
       │                   │ Answer key        │                   │
       │                   │<──────────────────│                   │
       │                   │                   │                   │
       │                   │ UPDATE attempt    │                   │
       │                   │ + result          │                   │
       │                   │──────────────────>│                   │
       │                   │                   │                   │
       │                   │ UPDATE mastery    │                   │
       │                   │ UPDATE spaced     │                   │
       │                   │ repetition        │                   │
       │                   │──────────────────>│                   │
       │                   │                   │                   │
       │ Correct/incorrect │                   │                   │
       │ + explanation     │                   │                   │
       │<──────────────────│                   │                   │
       │                   │                   │                   │
```

### 4.3 Mock Exam Flow

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Student   │     │    Exam     │     │ PostgreSQL  │     │    Redis    │
│   Browser   │     │   Engine    │     │  Database   │     │   (Timer)   │
└──────┬──────┘     └──────┬──────┘     └──────┬──────┘     └──────┬──────┘
       │                   │                   │                   │
       │ POST /exams/      │                   │                   │
       │ {examId}/sessions │                   │                   │
       │──────────────────>│                   │                   │
       │                   │ SELECT exam       │                   │
       │                   │ + sections        │                   │
       │                   │ + questions       │                   │
       │                   │──────────────────>│                   │
       │                   │                   │                   │
       │                   │ INSERT session    │                   │
       │                   │ + attempts        │                   │
       │                   │──────────────────>│                   │
       │                   │                   │                   │
       │                   │ Initialize timer  │                   │
       │                   │ in Redis          │                   │
       │                   │───────────────────────────────────────>│
       │                   │                   │                   │
       │ Session + exam    │                   │                   │
       │ (no answers)      │                   │                   │
       │<──────────────────│                   │                   │
       │                   │                   │                   │
       │                   │                   │                   │
       │ Timer sync (60s)  │                   │                   │
       │──────────────────>│                   │                   │
       │                   │ Get remaining     │                   │
       │                   │<──────────────────────────────────────│
       │ Remaining time    │                   │                   │
       │<──────────────────│                   │                   │
       │                   │                   │                   │
       │ POST answer       │                   │                   │
       │ (no feedback)     │                   │                   │
       │──────────────────>│                   │                   │
       │                   │ UPDATE attempt    │                   │
       │                   │──────────────────>│                   │
       │ Recorded          │                   │                   │
       │<──────────────────│                   │                   │
       │                   │                   │                   │
       │ Timer expires     │                   │                   │
       │ (auto-submit)     │                   │                   │
       │──────────────────>│                   │                   │
       │                   │ Or manual submit  │                   │
       │                   │                   │                   │
       │                   │ Calculate score   │                   │
       │                   │ UPDATE session    │                   │
       │                   │ (completed)       │                   │
       │                   │──────────────────>│                   │
       │                   │                   │                   │
       │                   │ INSERT analytics  │                   │
       │                   │ UPDATE mastery    │                   │
       │                   │──────────────────>│                   │
       │                   │                   │                   │
       │ Result + score    │                   │                   │
       │<──────────────────│                   │                   │
       │                   │                   │                   │
```

### 4.4 Parent Dashboard Flow

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Parent    │     │  Analytics  │     │ PostgreSQL  │
│   Browser   │     │   Service   │     │  Database   │
└──────┬──────┘     └──────┬──────┘     └──────┬──────┘
       │                   │                   │
       │ GET /analytics/   │                   │
       │ summary?studentId │                   │
       │──────────────────>│                   │
       │                   │ Verify parent-    │                   │
       │                   │ child relationship│                   │
       │                   │──────────────────>│                   │
       │                   │ Relationship      │                   │
       │                   │ exists            │                   │
       │                   │<──────────────────│                   │
       │                   │                   │                   │
       │                   │ SELECT study_     │                   │
       │                   │ sessions          │                   │
       │                   │ WHERE userId      │                   │
       │                   │──────────────────>│                   │
       │                   │ Sessions          │                   │
       │                   │<──────────────────│                   │
       │                   │                   │                   │
       │                   │ SELECT topic_     │                   │
       │                   │ analytics         │                   │
       │                   │──────────────────>│                   │
       │                   │ Topic data        │                   │
       │                   │<──────────────────│                   │
       │                   │                   │                   │
       │                   │ SELECT daily_     │                   │
       │                   │ summaries         │                   │
       │                   │──────────────────>│                   │
       │                   │ Daily data        │                   │
       │                   │<──────────────────│                   │
       │                   │                   │                   │
       │                   │ Aggregate &       │                   │
       │                   │ transform         │                   │
       │                   │                   │                   │
       │ Summary data      │                   │                   │
       │<──────────────────│                   │                   │
       │                   │                   │                   │
```

---

## 5. Security Architecture

### 5.1 Authentication Security

#### Password Security
- **Algorithm:** bcrypt with cost factor 12
- **Requirements:** Minimum 8 characters, at least 1 uppercase, 1 lowercase, 1 number
- **Storage:** Hash only, no plaintext ever stored
- **Reset:** Time-limited tokens (1 hour), single use

#### Session Security
- **Storage:** HTTP-only, Secure, SameSite=Strict cookies
- **Duration:** 7 days sliding window (30 days with "remember me")
- **Invalidation:** On password change, manual logout, or admin action
- **Token Rotation:** New token on each authentication

#### CSRF Protection
- **Method:** Double-submit cookie pattern
- **Implementation:** CSRF token in cookie, validated against header on state-changing requests
- **Exemption:** None (all state-changing requests protected)

### 5.2 Authorization Model

#### Role-Based Access Control (RBAC)

| Role | Permissions |
|------|-------------|
| **Parent** | Create/manage family, invite children, view children's progress, manage consent |
| **Student** | Practice questions, take exams, view own progress, update own profile |
| **Admin** | Manage all questions, verify answers, review AI content, manage users, view audit logs |

#### Resource-Level Authorization

Every protected operation checks authorization:

```
Operation → Auth Middleware → Role Check → Resource Ownership Check → Execute
```

**Examples:**
- Student accessing practice session: `session.userId === currentUser.id`
- Parent viewing child progress: `child.familyId ∈ parent.families`
- Admin verifying question: `currentUser.role === 'admin'`

### 5.3 API Security

#### Rate Limiting

| Endpoint Category | Limit | Window |
|-------------------|-------|--------|
| Authentication (login, register) | 5 requests | 1 minute |
| Password reset | 3 requests | 1 hour |
| API (general) | 100 requests | 1 minute |
| Practice answers | 30 requests | 1 minute |

**Implementation:** Redis-based sliding window counter

#### Input Validation

All inputs validated with Zod schemas:
- Request body: Full schema validation
- Query parameters: Type coercion and validation
- Path parameters: UUID validation
- File uploads: Type, size, and content validation

#### Output Sanitization

- HTML content: Sanitized with DOMPurify before rendering
- JSON responses: No sensitive fields (passwords, tokens) included
- Error messages: Generic messages for security errors

### 5.4 Data Security

#### Answer Key Protection

Students must NEVER access answer keys through any means:

1. **API Level:** Separate endpoint (`/api/admin/questions/{id}`) with admin-only access
2. **Query Level:** Practice/exam queries exclude answer key tables
3. **Response Level:** API response types explicitly omit answer fields
4. **Audit Level:** All answer key access is logged

**Verification:**
- Automated tests verify answer keys not in student API responses
- Code review checklist includes answer key protection

#### SQL Injection Prevention

- **Method:** Parameterized queries via Drizzle ORM
- **Raw Queries:** Allowed only in migrations, never in application code
- **Dynamic SQL:** Prohibited

#### XSS Prevention

- **Content Security Policy:** Strict CSP header
- **Output Encoding:** React's automatic escaping
- **Dangerous HTML:** Only with explicit sanitization

### 5.5 Infrastructure Security

#### HTTPS/TLS
- **Implementation:** Caddy with automatic Let's Encrypt certificates
- **Configuration:** TLS 1.2+ with strong cipher suites
- **HSTS:** Enabled with 1-year max-age

#### Security Headers

```http
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self';
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
X-XSS-Protection: 1; mode=block
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

#### Container Security
- Non-root user in containers
- Read-only filesystem where possible
- No sensitive data in images
- Secrets via environment variables

---

## 6. Privacy Compliance

### 6.1 Regulatory Framework

The platform is designed for children under 13 in Indonesia and must comply with:

1. **Indonesia UU 27/2022 (PDP Law):** Personal Data Protection Law
2. **PP 17/2025:** Government Regulation on Personal Data Protection Implementation
3. **COPPA principles** (corrected from "COPRA", 2026-11-21): as best practice for children's online privacy

### 6.2 Child Privacy Defaults

All child accounts have maximum privacy by default:

| Feature | Default | Parent Control |
|---------|---------|----------------|
| Public profile | Disabled | Cannot enable |
| Leaderboards | Not included | Cannot opt-in |
| Social features | Disabled | Cannot enable |
| Behavioral advertising | Prohibited | N/A |
| Data sharing with third parties | Prohibited | N/A |
| Activity visible to other students | Disabled | Cannot enable |

### 6.3 Data Minimization

#### Data Collected from Children

| Data Type | Purpose | Retention |
|-----------|---------|-----------|
| Email | Account identification | Account lifetime + 30 days |
| First/last name | Display to parent | Account lifetime |
| Display name | Self-selected identifier | Account lifetime |
| Practice answers | Learning analytics | 2 years |
| Exam results | Progress tracking | 5 years |
| Session timestamps | Usage tracking | 1 year |
| IP address (hashed) | Security only | 30 days |

#### Data NOT Collected from Children

- Precise geolocation
- Device identifiers (beyond session)
- Contacts or social connections
- Photos (unless parent-uploaded avatar)
- Behavioral data for advertising
- Biometric data

### 6.4 Parental Consent Workflow

#### Consent Types

1. **Data Collection Consent:** Required for account creation
2. **Learning Analytics Consent:** Optional, enables progress tracking
3. **Progress Reports Consent:** Optional, enables email reports to parent

#### Consent Recording

```typescript
interface ParentalConsentRecord {
  id: string;
  childId: string;
  parentId: string;
  familyId: string;
  consentType: "data_collection" | "learning_analytics" | "progress_reports";
  status: "pending" | "granted" | "revoked";
  grantedAt: string | null;
  revokedAt: string | null;
  ipAddress: string;          // Hashed
  userAgent: string;
  consentFormVersion: string; // Version of consent form shown
}
```

#### Consent Lifecycle

```
Child Registration
       │
       ▼
Pending Consent State
       │
       ▼
Parent Views Consent Form
       │
       ▼
Parent Grants Consent (or Denies)
       │
       ├──── Grant ────> Account Activated
       │                        │
       │                        ▼
       │                   [Learning Enabled]
       │
       └──── Deny ────> Account Cannot Proceed
                              │
                              ▼
                         Data Deleted (30 days)
```

### 6.5 Data Subject Rights

#### Right to Access
- Parents can view all data collected about their children
- Export in machine-readable format (JSON, CSV)

#### Right to Rectification
- Parents can update child's profile information
- Error corrections logged for audit

#### Right to Erasure
- Parents can request account deletion
- Deletion completed within 30 days
- Anonymized aggregate statistics retained

#### Right to Portability
- Export all personal data and learning records
- Standard format (JSON) for potential migration

### 6.6 Data Retention Policy

| Data Category | Retention Period | After Deletion |
|---------------|------------------|----------------|
| Account data | Account lifetime | Deleted within 30 days |
| Practice answers | 2 years | Anonymized for aggregate |
| Exam results | 5 years | Anonymized for aggregate |
| Session logs | 1 year | Deleted |
| Audit logs | 90 days minimum | Deleted after 2 years |
| Consent records | Permanent | Anonymized after deletion |

### 6.7 Security Measures for Personal Data

#### Encryption
- **In Transit:** TLS 1.2+ for all connections
- **At Rest:** PostgreSQL transparent data encryption (if available)
- **Backups:** Encrypted storage

#### Access Controls
- Role-based access to personal data
- Admin access logged in audit trail
- Parental consent verified before data access

#### Breach Response
- Incident response plan documented
- Notification within 72 hours of discovery
- Affected users notified via email
- Regulatory notification as required by UU 27/2022

---

## 7. Out of Scope

The following items are explicitly out of scope for the initial release:

### 7.1 Features

1. **PDF Importer Redevelopment:** The existing Python PDF importer is preserved; no new importer development
2. **Mobile Applications:** Native iOS/Android apps are future work
3. **Offline Mode:** All features require internet connectivity
4. **Social Features:** No messaging, forums, or friend connections
5. **Gamification beyond progress tracking:** No badges, achievements, or rewards
6. ~~**Multi-language Support:** Indonesian and English only (no extensibility framework)~~ Superseded 2026-11-21: English first with an extensible locale model (Reconciliation R1)
7. **Video Content:** No video hosting or streaming
8. **Live Tutoring:** No real-time tutoring or video calls
9. **Payment Processing:** no payment provider in the initial release; the architecture is payment-ready through plans and entitlements (superseded 2026-11-21, Reconciliation R1)
10. **Third-party Integrations:** No LMS, SSO, or third-party auth providers

### 7.2 Technical

1. **Microservices Architecture:** Monolithic Next.js application
2. **Kubernetes Deployment:** Docker Compose only
3. **Read Replicas:** Single PostgreSQL instance
4. **Redis Cluster:** Single Redis instance
5. **CDN Integration:** Direct MinIO serving (CDN is future work)
6. **Real-time Collaboration:** No WebSocket-based features
7. **Full-text Search Engine:** PostgreSQL full-text search only (no Elasticsearch)
8. **Message Queue:** Redis-based only (no RabbitMQ/Kafka)

### 7.3 Content

1. **Non-JISMO Questions:** Only JISMO past-paper questions
2. **Auto-generated Questions:** No AI-generated questions, only AI enrichment of existing
3. **User-created Content:** No user-generated questions or shared content
4. **Curriculum Mapping:** No formal curriculum alignment beyond JISMO structure

---

## Appendix A: Error Handling Specification

### Error Response Format

All API errors follow this format:

```typescript
interface APIError {
  error: {
    code: string;        // Machine-readable code
    message: string;     // Human-readable message
    details?: unknown;   // Additional context (validation errors, etc.)
    requestId: string;   // For support reference
  };
}
```

### Error Codes

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `AUTH_INVALID_CREDENTIALS` | 401 | Email or password incorrect |
| `AUTH_TOKEN_EXPIRED` | 401 | Session or verification token expired |
| `AUTH_UNAUTHORIZED` | 401 | Authentication required |
| `AUTH_FORBIDDEN` | 403 | Role or resource access denied |
| `VALIDATION_ERROR` | 400 | Request validation failed |
| `RESOURCE_NOT_FOUND` | 404 | Requested resource doesn't exist |
| `RESOURCE_CONFLICT` | 409 | Resource already exists or conflict |
| `RATE_LIMITED` | 429 | Too many requests |
| `INTERNAL_ERROR` | 500 | Unexpected server error |

### Error Handling by Layer

#### API Layer
- Catches all errors
- Logs internal errors with stack trace
- Returns sanitized error to client
- Includes request ID for correlation

#### Service Layer
- Throws typed errors with codes
- Includes relevant context
- Does not expose internal details

#### Database Layer
- Wraps database errors
- Maps constraint violations to domain errors
- Logs query errors with query context

---

## Appendix B: Testing Requirements

### Unit Tests

- All service functions
- Utility functions
- Validation schemas
- Adaptive learning algorithms
- Spaced repetition calculations

### Integration Tests

- API endpoints (auth, CRUD operations)
- Database queries
- Redis caching
- MinIO storage operations

### E2E Tests

- Critical user journeys:
  1. Parent registration → verification → family creation
  2. Child invitation → registration → consent → practice
  3. Full practice session with adaptive algorithm
  4. Complete mock exam flow
  5. Parent viewing child progress
  6. Admin question verification workflow

### Security Tests

- Authentication bypass attempts
- Authorization boundary testing
- Rate limiting verification
- Input validation fuzzing
- SQL injection attempts
- XSS vulnerability scanning
- CSRF token validation

### Performance Tests

- API response time benchmarks (<200ms for most endpoints)
- Database query performance
- Concurrent user simulation
- Session scalability

---

## Appendix C: Monitoring & Observability

### Health Check Endpoints

```
GET /api/health
Response: { status: "healthy", checks: { db: "ok", redis: "ok", storage: "ok" } }
```

### Logging Standards

- **Format:** JSON structured logging
- **Levels:** ERROR, WARN, INFO, DEBUG
- **Fields:** timestamp, level, message, requestId, userId, duration
- **Sensitive Data:** Never log passwords, tokens, or PII

### Metrics (Future Implementation)

- Request rate and latency
- Error rate by endpoint
- Database connection pool status
- Cache hit rate
- Storage utilization

---

## Appendix D: Deployment Checklist

### Pre-deployment

- [ ] All environment variables configured
- [ ] Database migrations applied
- [ ] Seed data loaded (subjects, grade levels, topics)
- [ ] MinIO buckets created
- [ ] SSL certificates provisioned
- [ ] Rate limiting configured
- [ ] Backup strategy implemented

### Post-deployment

- [ ] Health check passing
- [ ] Authentication flow tested
- [ ] Question bank accessible
- [ ] Practice session creation tested
- [ ] Error logging verified
- [ ] Performance baseline established

---

*Document Version: 1.0*
*Last Updated: 2025*
*Status: Design Complete - Pending Implementation*
