# 0009: No child date of birth; documented consent lifecycle

- Status: Accepted (consent lifecycle pending professional Indonesian legal review)
- Date: 2026-11-21
- Decided by: product owner

## Decision
- Do not collect a child's date of birth in the initial release unless it becomes demonstrably necessary (data minimisation).
- Implement a documented parental consent lifecycle. A parent can withdraw consent, which disables the linked child's access. The effects on sessions, access, personal data, learning history, deletion requests and legally required retention are defined in `docs/SECURITY_AND_PRIVACY.md` section "Consent lifecycle".

## Consequences
The workflow is flagged for professional Indonesian legal review. Nothing in the product or docs may claim legal compliance before that review.
