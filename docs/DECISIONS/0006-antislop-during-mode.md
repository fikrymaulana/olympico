# 0006: Anti-Slop runs in DURING mode

- Status: Accepted
- Date: 2026-11-21
- Decided by: product owner

## Decision
Apply the Anti-Slop rules while building UI. Every UI delivery ends with a Delivery Gate PASS/FAIL report with evidence (see `DESIGN.md` section 5). This is a project decision; it does not change the user's global antislop setting.
