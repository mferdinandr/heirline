## Context

Source of truth section 16. Judges will clone and run it.

## Goals / Non-Goals

**Goals:**
- Deterministic, idempotent demo with clear pass/fail per scenario.

**Non-Goals:**
- New product features.

## Decisions

- **Scenario per file** reusing public APIs only; no private shortcuts.
- **Evidence writer** appends rows; never edits earlier rows.
- **Timers labelled DEMO** in output.

**Interfaces touched from earlier changes:** none; additive only.

## Risks / Trade-offs

- [Testnet flakiness] -> retries with backoff and an offline mode.
