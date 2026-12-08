# DESIGN.md

Visual direction and design-quality requirements for JISMO. This file is **data for agents** (identity, palette, type, mood, dials). Under the Anti-Slop rules it is the "direction" layer; the Anti-Slop skill is the filter applied on top.

Last reviewed: 2026-11-21.

---

## 1. Status before 2026-11-21 (historical): no approved visual direction existed

> Superseded: the direction in section 3 was approved on 2026-11-21 and applied to the code in T-110 (tokens in `tailwind.config.ts`, base styles in `src/app/globals.css`, fonts in `src/app/layout.tsx`). The table below records what the scaffold had before.

The recovery on 2026-11-21 found **no recorded JISMO visual design decisions**: no brand guide, logo, references, or design rationale in either codebase. What exists is what the previous agent put in config:

| Item | Where | What it is | Approved? |
|---|---|---|---|
| Colors | `tailwind.config.ts` | Tailwind's stock blue (`primary`), yellow (`secondary`), green, red, amber, zinc scales, renamed | No. Default palette, no recorded reason. |
| Font | `src/app/layout.tsx` | Inter via `next/font` | No. No recorded reason. |
| Shadows | `tailwind.config.ts` | `soft`, `soft-lg`, `soft-xl` | No. |
| Motion | `tailwind.config.ts` | fade-in, slide-up/down, scale-in (0.2s) | No. |
| Components | `src/app/globals.css` | `.btn*`, `.input`, `.card`, `.focus-ring`, `.sr-only` | No. |
| Theme | `src/app/globals.css` | Body colors flip under `prefers-color-scheme: dark`; page markup uses fixed light classes, so dark mode is inconsistent | No. |
| Subject colors | `src/lib/db/seed.ts` | Mathematics `#3b82f6`, Science `#22c55e` | No. |
| Importer UI | `jismo-paper-importer/app.py`, `quiz_ui.py` | Streamlit defaults (internal tool) | Not relevant to the product look. |

These values are **preserved as-is** (nothing was changed) but must be treated as placeholders, not as identity. Under Anti-Slop R-37, any UI built before direction is set must be labeled **"draft without direction"** with dials **ENERGY 1 / RHYTHM 1 / MOTION 1**.

## 2. What is known about the product (inputs for direction)

These come from the confirmed requirements, not from a designer:

- Audience: children in Primary 1 to 6 (about ages 6 to 12) as learners; parents as account owners and dashboard readers; platform admins.
- Content: JISMO Mathematics and Science questions, many of them visual (diagrams, clocks, graphs, tables, shapes, picture answer choices). Question images must be shown crisply and large enough on a phone.
- Context: Indonesia first, English UI first, multilingual later. Text must not be baked into images.
- Two different emotional registers: a child doing practice or a timed mock exam (focus, encouragement, low anxiety), and a parent reading analytics (clarity, trust).

## 3. Direction: "Cut-Paper Workbook" (APPROVED by owner 2026-11-21)

The owner asked for a design that is kid-friendly and fun; this agent recommendation was approved on 2026-11-21 (section 6). It is now the project's visual direction. Section 1 describes the pre-direction placeholders that this replaces once UI work starts. Items marked as needing approval below (logo, mascot, dark mode) are still open.

**Design Read:** Reading this as: a practice-and-exam learning app for Indonesian primary pupils aged 6 to 12 (with a parent dashboard), in a tactile cut-paper workbook style, dials per surface below.

**Idea in one line:** the app feels like a bright paper workbook with cut-out pieces you can press. Chunky ink outlines and hard offset shadows make every tappable thing look like a physical card that pushes down when tapped.

### Personality
Cheerful, encouraging, never babyish (12-year-olds must not feel talked down to), calm when it matters (exams).

### Palette (contrast checked, WCAG AA)

| Role | Name | Hex | Use | Reason |
|---|---|---|---|---|
| Background | Paper | `#FFF7E8` | Page background | Warm workbook paper; softer on young eyes than pure white |
| Text, outlines, shadows | Ink | `#1E2A47` | Body text (13.35:1 on Paper), 2px outlines, offset shadows | One dark "pen" colour ties the cut-paper look together |
| Secondary text | Soft Ink | `#5A6478` | Captions, metadata (5.59:1) | Readable hierarchy without grey-on-grey |
| Core: Mathematics | Pool Blue | `#1767B8` | Subject tabs, Maths chips (white text 5.72:1) | Subject colour coding helps children find their place |
| Core: Science | Plum | `#7A3E9D` | Subject tabs, Science chips (white text 6.99:1) | Kept clear of green so it never reads as "correct" |
| Highlight | Sunshine | `#FFC93C` | Progress fills, streak moments, selected-tab underline. Ink text only (9.25:1) | The "fun" colour, used for celebration |
| Accent (one per screen) | Tangerine | `#F07B1D` | Fill of the single primary action button, with Ink text (5.11:1) | One deliberate accent. **Never used as text** (2.61:1 on Paper fails) |
| Feedback: correct | Correct Green | `#1E7A34` (tint `#E3F4E6`) | Correct answer state, always with a check icon and words | Never colour-only |
| Feedback: wrong | Try-Again Red | `#B3261E` (tint `#FBE6E4`) | Wrong answer state, always with an icon and words | Distinct from Tangerine so buttons never look like errors |

Core palette = Pool Blue + Plum + Sunshine; accent = Tangerine. Feedback colours are semantic and only appear on answers.

### Typography
- **Display: Fredoka** (headings, big numbers in celebrations). Rounded, friendly letterforms that feel playful without being a novelty font.
- **Body and UI: Lexend.** Designed to reduce visual stress and improve reading fluency; clear, unambiguous numerals, which matters for maths.
- Numbers in timers, scores and tables use `font-variant-numeric: tabular-nums` so they don't jitter.
- Minimum body size 18px on student screens (young readers), 16px on parent screens.
- Both are Google Fonts loaded through `next/font`, which self-hosts them at build time (fits the self-hosted requirement).
  - 2026-11-21 update (KI-066): the font files are now committed in `src/app/fonts/` (variable, Latin subset, SIL OFL) and loaded with `next/font/local`, so builds no longer download from Google. Source and checksums: `src/app/fonts/README.md`.

### Identity motif: cut-paper pieces
- Cards, choices and buttons: 2px Ink outline + hard offset shadow `4px 4px 0 Ink`. On press, the piece moves down into its shadow (translate 4px, shadow 0). The shadow is the elevation cue **and** the "this can be pressed" affordance (R-12 reason).
- Subject identity appears as a coloured **tab** sticking out of the top of a card, like a workbook divider. No coloured left stripes.
- Radius: 14px cards, 12px buttons, 10px inputs, full round only for small avatar initials. No pills by default (R-11).
- No background grids, blobs, gradients or glow. Paper colour plus outlines carry the identity.

### Dials per surface
| Surface | ENERGY | RHYTHM | MOTION | Why |
|---|---|---|---|---|
| Student home and practice picker | 3 | 2 | 2 | The fun surface: big subject tabs, Sunshine progress, playful headings |
| Practice question screen | 2 | 1 | 2 | One focal point (the question); motion only for answer feedback |
| Mock exam | 1 | 1 | 1 | Focus and low anxiety; same outlines, no celebration until the end |
| Parent dashboard | 1 | 2 | 1 | Clarity and trust; same palette, calmer use of it |
| Admin | 1 | 1 | 1 | Tool, not toy |

### Motion (all disabled under `prefers-reduced-motion`)
- Press-down on every pressable piece (120ms): physical feedback.
- Correct answer: choice card "pops" once (200ms) and the check icon draws in. Wrong answer: a single short shake (no repeat), then the Hint button is offered.
- Progress bar fills with Sunshine as questions are answered.
- Nothing loops; nothing moves while a child is reading a question.

### Assets that need owner approval (R-23)
- **Logo:** text wordmark "JISMO" in Fredoka until a real logo is supplied. `[LOGO]` (Note 2026-12-08: the wordmark now reads "Olympico", ADR 0017.)
- **Mascot:** not proposed by default. A mascot could add a lot of charm for younger pupils; only if the owner asks for one.
- **Avatars:** initial-based circles in subject colours, no generated faces.

### Light/dark
Proposed **light only**, for a brand reason: the identity is printed paper with ink outlines, and the users are children studying mostly in the daytime (R-21). The current `globals.css` dark-mode flip would be removed. If the owner wants dark mode, both modes must be built and verified (R-34).

### Copy voice
Short, warm, specific. "Nice! 45 is right." / "Not quite. Want a hint?" No exclamation spam, no em dashes, no buzzwords. Buttons name the action: "Start 10 questions", "Show hint", "Finish exam".

## 4. Design quality requirements (apply regardless of direction)

- Accessibility: WCAG AA contrast; keyboard operable; visible focus; labels on all fields; `prefers-reduced-motion` respected; tap targets at least 44px.
- Mobile first: no horizontal overflow at 320px; question images scale without cropping.
- Every data view has empty, loading, and error states.
- Exam timer: always visible, never color-only, announced to screen readers at sensible intervals, not anxiety-inducing for young children.
- No fabricated numbers, testimonials, or trust claims anywhere (marketing pages included).
- Students never see PDF links or answer keys before submission; the UI must not hint at them.
- No text in images where it would block translation.

## 5. Anti-Slop workflow

**Skill:** installed at `~/.claude/skills/antislop` (core) plus `antislop-ui`, `antislop-human`, `antislop-layoutmobile`, `antislop-copywriting`, `antislop-code`. Version 3.2.31 (from its `VERSION` file) on 2026-11-21. Do not reinstall.

**Mode:** no saved preference (`~/.config/antislop/settings.json` absent). The skill asks each session: **DURING** (apply while building, end with Delivery Gate) or **AFTER** (numbered audit in `anti-slop/audit-NNN-YYYY-MM-DD.md`, fix only approved items). **Mode: DURING** (owner choice 2026-11-21, ADR 0006).

**Steps that always run, in either mode:**
1. Settle direction before building (R-37). Direction approved 2026-11-21 (section 3); use its per-surface dials.
2. Ask before creating any asset: logo, avatars, statistics, testimonials, navigation structure (R-23).
3. Declare a Design Read line before generating.
4. Run the Delivery Gate before delivering.

**Delivery Gate evidence required** (a PASS without evidence is not a PASS):
- Block 1 Hard Gate (R-02, R-03, R-17, R-18, R-23 to R-28, R-32 to R-40): all answers "no". R-35 needs a recorded click-through of every interactive element, per theme and at mobile width, with console checked.
- Block 2 Purpose-Gate: a written one-line reason for each technique used.
- Block 3 Liveliness: dials declared and matched, focal point, structural whitespace, one accent, identity motif, Design Read.
- Block 4 Craftsmanship and Quality Locks (C-1 to C-5, R-05, R-11, R-15, R-16, R-20, R-21, R-29, R-30, R-31).
- Store the gate report with the change (PR description or `anti-slop/gate-NNN-YYYY-MM-DD.md`), and reference it in `project-management/CHANGELOG.md`.

**If the agent cannot load the skill:** say so in the handover, apply sections 4 and 5 manually, and do not claim the skill was used.

**Use log:**
- 2026-11-21: skill loaded for the recovery session. No UI built or audited; no Delivery Gate run.
- 2026-11-21: direction proposal (section 3) written with the skill's rules applied; palette contrast computed with a WCAG formula script. No UI built; no Delivery Gate run.
- 2026-11-21: T-110 tokens and preview home page built in DURING mode with `antislop` + `antislop-ui`; Delivery Gate PASS with evidence in `anti-slop/gate-001-2026-11-21.md`.
- 2026-11-21: owner approved the direction. UI built from now on is no longer "draft without direction"; it still needs a Delivery Gate per delivery.

## 6. Decision log (visual)

Record each visual decision with a one-line reason (R-31). Empty until direction exists.

| Date | Decision | Reason | By |
|---|---|---|---|
| 2026-11-21 | Adopt "Cut-Paper Workbook" direction (section 3) | Kid-friendly and fun, tactile press affordance, calm variant for exams and parents | Owner approved (agent proposal) |
| 2026-11-21 | Palette: Paper, Ink, Pool Blue (Maths), Plum (Science), Sunshine highlight, Tangerine accent | Subject coding, one accent, contrast checked to WCAG AA | Owner approved |
| 2026-11-21 | Type: Fredoka display, Lexend body, tabular numerals | Friendly headings; readable body and unambiguous digits for maths | Owner approved |
| 2026-11-21 | Motif: 2px ink outline + 4px hard offset shadow, press-down | Elevation and "pressable" cue in one gesture | Owner approved |
| 2026-11-21 | Static pieces get outline only; the hard shadow is reserved for pressable pieces | The shadow means "press me"; putting it on static cards would mislead | Agent, while building T-110 |
| 2026-11-21 | Headline accent is a Sunshine highlighter stroke | One deliberate accent on pages with no primary action; reads as a marker on paper | Agent, while building T-110 |
| 2026-11-21 | Light theme only (for now) | Printed-paper identity; daytime study | Owner approved with the direction; dark mode can be requested later |
