# DESIGN.md

Visual direction and design-quality requirements for JISMO. This file is **data for agents** (identity, palette, type, mood, dials). Under the Anti-Slop rules it is the "direction" layer; the Anti-Slop skill is the filter applied on top.

Last reviewed: 2026-11-21.

---

## 1. Honest status: no approved visual direction exists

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

## 3. Direction to be filled in by the product owner

Leave these as `[TO DECIDE]` until the owner answers. Do not invent them.

- Identity / personality: `[TO DECIDE]`
- Logo: `[LOGO]` placeholder (product name as text) until supplied
- Core palette (2 to 3) + 1 accent, with reasons: `[TO DECIDE]`
- Typeface(s), with a reason tied to young readers and numerals: `[TO DECIDE]`
- Identity motif: `[TO DECIDE]`
- Dial: `ENERGY ? / RHYTHM ? / MOTION ?` `[TO DECIDE]` (student and parent surfaces may differ)
- Light/dark: `[TO DECIDE]` (if both ship, both must work: R-34)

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

**Mode:** no saved preference (`~/.config/antislop/settings.json` absent). The skill asks each session: **DURING** (apply while building, end with Delivery Gate) or **AFTER** (numbered audit in `anti-slop/audit-NNN-YYYY-MM-DD.md`, fix only approved items). Record the user's choice here once made: `Mode: [TO DECIDE]`.

**Steps that always run, in either mode:**
1. Settle direction before building (R-37). Until section 3 is filled, label output "draft without direction", dials 1/1/1.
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

## 6. Decision log (visual)

Record each visual decision with a one-line reason (R-31). Empty until direction exists.

| Date | Decision | Reason | By |
|---|---|---|---|
