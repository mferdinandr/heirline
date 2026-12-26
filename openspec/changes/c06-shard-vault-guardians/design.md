## Context

Source of truth 10.9: guardians can only delay, up to a maximum, e.g. 2-of-3.

## Goals / Non-Goals

**Goals:**
- Guardians can delay but never take over or cancel.

**Non-Goals:**
- Guardian rotation UX.

## Decisions

- **Commit:** `SHA-256(domain || sorted pubkeys || threshold || salt)`; keys revealed at delay time.
- **Cap:** `delay_used` increases per delay, rejected beyond `MAX_DELAY` constant.
- **Frozen:** new error codes appended after existing ones.

**Interfaces touched from earlier changes:** none; additive only.

## Risks / Trade-offs

- [Guardian collusion] -> bounded by cap; documented.
