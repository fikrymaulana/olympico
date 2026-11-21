# Design Review: JISMO Learning Platform Product Specification

**Document Reviewed:** `/Users/fikry/Devbox/olympico/docs/PRODUCT_SPECIFICATION.md`  
**Reviewer:** Design Review Subagent  
**Date:** 2025

---

## Findings

### HIGH

1. **Missing Consent Form Version Tracking (Section 1.2.4, Section 6.4)**  
   The spec states consent records include `consentFormVersion` but the actual schema in `src/lib/db/schema/families.ts` does NOT include this field in the `parentalConsent` table. This is a compliance gap.
   
   **Fix:** Add `consentFormVersion` column to the `parentalConsent` table schema:
   ```typescript
   consentFormVersion: text('consent_form_version').notNull().default('1.0'),
   ```

2. **Incomplete Adaptive Algorithm Specification (US-1.4.3, US-1.6.2)**  
   The spec claims "Adaptive algorithm parameters are documented and deterministic" but provides no actual algorithm specification. US-1.4.3 says "3 correct answers → increase difficulty, 2 wrong → decrease" but doesn't define:
   - What difficulty levels exist and their numeric mappings
   - How questions are selected within a difficulty band
   - The exact transition rules between levels
   - How the "streak counters" interact with the difficulty levels
   
   **Fix:** Add a dedicated "Adaptive Learning Algorithm Specification" section that defines:
   - Numeric difficulty scale (e.g., 1-10)
   - Exact question selection formula (weighted random, priority queue, etc.)
   - State transition table for difficulty adjustments
   - Edge cases (new user with no history, mastery score boundaries)

3. **SM-2 Algorithm Parameters Not Fully Documented (US-1.6.2)**  
   The spec references SM-2 algorithm but doesn't specify:
   - The quality rating scale used (SM-2 uses 0-5)
   - How student answer correctness maps to quality ratings
   - Minimum ease factor floor (SM-2 suggests 1.3)
   - Interval calculation formula modifications, if any
   
   **Fix:** Add explicit SM-2 parameter mapping:
   ```
   Quality Rating Mapping:
   - Correct answer (first try): quality = 5
   - Correct answer (after review): quality = 4
   - Incorrect answer: quality = 2
   - Skipped: quality = 0
   
   Ease Factor Floor: 1.3
   Interval Formula: interval = max(1, round(interval * easeFactor))
   ```

4. **Question Types Mismatch Between Spec and Schema (US-1.3.1, Section 2.3)**  
   Spec US-1.3.1 lists question types: "single choice, multiple select, true/false, numeric, fill-blank, matching, visual" but:
   - The schema in `questions.ts` only defines: `multiple_choice`, `short_answer`, `essay`
   - API spec in Section 2.3 shows: `questionType: "multiple_choice" | "short_answer" | "essay"`
   - The QuestionCard component spec mentions all seven types including "visual: Click-to-select on image"
   
   **Fix:** Either:
   - Update the schema enum to include all seven types: `'single_choice' | 'multiple_select' | 'true_false' | 'numeric' | 'fill_blank' | 'matching' | 'visual'`
   - OR document how `multiple_choice` with specific configurations represents each type

### MEDIUM

5. **Unspecified Child Age Verification (Section 6.2, US-1.2.3)**  
   The platform is for "children under 13" and consent requirements differ for under-13, but there's no mechanism to:
   - Collect date of birth
   - Verify age claims
   - Handle edge cases (child claims to be 14, parent confirms under 13)
   
   **Fix:** Add age collection to child registration flow:
   - Add `dateOfBirth` field to users table (nullable, only for students)
   - Add validation: if age >= 13, different consent flow applies
   - Document the trust model (parent attestation vs. verification)

6. **Mastery Score Calculation Not Defined (US-1.6.1)**  
   Spec states "Mastery score calculated from: accuracy, time spent, question difficulty" but provides no formula. The schema shows `masteryScore: real` (0-100) but calculation method is unspecified.
   
   **Fix:** Define the mastery calculation formula:
   ```
   masteryScore = (accuracyWeight * accuracy) + 
                  (speedWeight * normalizedSpeed) + 
                  (difficultyWeight * avgDifficulty)
   
   Where:
   - accuracy = correctAnswers / totalAttempts
   - normalizedSpeed = clamp(timeSpent / expectedTime, 0, 1)
   - avgDifficulty = average difficulty score of attempted questions (normalized 0-1)
   - weights sum to 1.0 and are configurable per subject
   ```

7. **Timer Sync Behavior on Disconnect Not Specified (US-1.5.3)**  
   Spec says "Client disconnection does not lose time" and "Timer syncs with server every 60 seconds" but doesn't specify:
   - What happens if client reconnects after 60+ seconds of disconnection
   - Whether server continues countdown or pauses
   - How to handle clock drift between client and server
   
   **Fix:** Add explicit reconnection policy:
   ```
   On reconnect:
   - Server sends authoritative remaining time
   - Client adjusts display immediately
   - If disconnect > 120 seconds: log warning, continue exam
   - Server never pauses timer (only pause button can pause)
   ```

8. **Consent Revocation Flow Incomplete (US-1.2.4, Section 6.5)**  
   Spec says "Consent can be revoked, which deactivates child account" and "Right to Erasure" mentions "Deletion completed within 30 days" but doesn't specify:
   - Who can revoke (parent only? parent + admin?)
   - Whether revocation requires confirmation
   - What happens to in-progress sessions
   - Whether data is soft-deleted first, then hard-deleted
   
   **Fix:** Add consent revocation workflow:
   ```
   1. Parent requests revocation via dashboard
   2. System shows warning: "This will deactivate [child]'s account permanently"
   3. Parent confirms with password re-entry
   4. Child account immediately set to `isActive = false`
   5. In-progress sessions terminated
   6. Scheduled job hard-deletes data after 30-day grace period
   7. Parent receives confirmation email
   ```

9. **Answer Key Protection Not Verified Against GraphQL/Alternative Endpoints (Section 5.4)**  
   Spec documents REST API protection but the Next.js app could have:
   - Server actions that accidentally expose answer keys
   - React Server Components that leak data in HTML
   - WebSocket events that include answer data
   
   **Fix:** Add explicit protection requirements:
   ```
   Answer key protection applies to:
   - All REST API endpoints
   - All server actions
   - All RSC serialized props
   - All WebSocket/SSE events
   - Error messages and logs
   
   Automated test required: grep for "answerKey" in all client-bound code paths.
   ```

10. **Family Invite Code Not in Schema (US-1.2.1)**  
    US-1.2.1 states "Family has unique invite code for child invitations" but the `families` table in `families.ts` does not include an `inviteCode` field. The `childInvitations` table has individual tokens, but no family-level invite code.
    
    **Fix:** Either:
    - Add `inviteCode` to families table: `inviteCode: text('invite_code').unique()`
    - OR remove the claim from US-1.2.1 if family-level codes aren't implemented

11. **Difficulty Distribution for Random Practice Undefined (US-1.4.1)**  
    Spec says "Questions are selected with appropriate difficulty distribution" but doesn't define what "appropriate" means.
    
    **Fix:** Specify distribution:
    ```
    Default distribution for random practice:
    - 20% easy questions
    - 50% medium questions
    - 20% hard questions
    - 10% challenge questions
    
    Distribution configurable per subject/grade level.
    ```

12. **Practice Session Expiration Not Defined (Section 2.4)**  
    API spec shows `expiresAt: string | null` for practice sessions but doesn't specify when sessions expire or what happens to in-progress data.
    
    **Fix:** Add session expiration policy:
    ```
    Practice sessions expire after:
    - 24 hours of inactivity for untimed sessions
    - Time limit + 30 min grace for timed sessions
    - Expired sessions marked 'abandoned', partial progress saved
    ```

### NIT

13. **Inconsistent Error Code Naming Convention (Appendix A)**  
    Error codes mix snake_case (`AUTH_INVALID_CREDENTIALS`) with implied patterns. Consider standardizing to a documented convention.
    
    **Fix:** Document pattern: `DOMAIN_ERROR_TYPE` (e.g., `AUTH_TOKEN_EXPIRED`, `VALIDATION_INPUT_INVALID`)

14. **Missing Content Security Policy for MinIO Assets (Section 5.5)**  
    CSP shows `img-src 'self' data: https:` but MinIO assets might need explicit domain if served from different origin.
    
    **Fix:** Either:
    - Confirm MinIO is served from same origin
    - OR add MinIO domain to CSP: `img-src 'self' data: https: minio.example.com`

15. **Typo in Section 6.1**  
    References "COPRA principles" but should be "COPPA" (Children's Online Privacy Protection Act).
    
    **Fix:** Change "COPRA" to "COPPA" in Section 6.1.

---

## Verified Assumptions

1. **Database Schema Exists and Matches Spec Intent** - Verified the existence of comprehensive schema files in `src/lib/db/schema/` covering users, families, questions, quiz, exams, and adaptive learning.

2. **Question Bank Architecture is Properly Relational** - Confirmed questions table has proper foreign keys to subjects, grade levels, and that answer keys are stored separately from questions (meeting the security requirement).

3. **Spaced Repetition Parameters are in Schema** - Confirmed `spacedRepetitionSchedules` table includes `easeFactor`, `interval`, and `repetitions` fields required for SM-2 implementation.

4. **Three-Role RBAC is Implemented** - Verified `userRoleEnum` in users schema includes exactly `parent`, `student`, and `admin` as specified.

5. **Parental Consent Tracking Schema Exists** - Confirmed `parentalConsent` table with `consentType`, `status`, `grantedAt`, `revokedAt` fields.

6. **Exam Timer Infrastructure in Schema** - Confirmed `examTimers` table with `remainingSeconds`, `isPaused`, `pausedAt` fields for server-authoritative timing.

7. **Mastery Tracking Schema Supports Spec Requirements** - Confirmed `userMastery` table with `masteryLevel`, `masteryScore`, `totalAttempts`, `correctAttempts` fields.

---

## Unverified/Wrong Assumptions

1. **"Family has unique invite code" (US-1.2.1)** - WRONG. Schema shows no `inviteCode` field on families table.

2. **"Consent record includes consentFormVersion" (Section 6.4)** - WRONG. Schema shows no `consentFormVersion` field on parentalConsent table.

3. **"Question types: single choice, multiple select, true/false, numeric, fill-blank, matching, visual" (US-1.3.1)** - WRONG. Schema only defines `multiple_choice`, `short_answer`, `essay`.

4. **"Algorithm parameters are documented and deterministic" (US-1.4.3, US-1.6.2)** - UNVERIFIED. No algorithm specification exists in the document or codebase.

5. **"Mastery score calculated from: accuracy, time spent, question difficulty" (US-1.6.1)** - UNVERIFIED. No formula or weights are specified.

---

## Verdict

**HIGH Findings: 4**  
**MEDIUM Findings: 8**

**Verdict: CHANGES_REQUESTED**

The document requires revision before implementation. Key issues include schema mismatches with spec claims, missing algorithm specifications for adaptive learning, and incomplete privacy/compliance flows.
