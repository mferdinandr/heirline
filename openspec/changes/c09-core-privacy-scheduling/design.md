## Context

Source of truth 8.2, 9.3, 11.3. A deposit of 50,000 followed by ten withdrawals of 5,000 is trivially linkable.

## Goals / Non-Goals

**Goals:**
- Deterministic outputs under a seeded RNG.
- Clear warnings instead of silent weak privacy.

**Non-Goals:**
- Calling the pool (c10).

## Decisions

- **Denominations:** allowed standard set per token; plan uses the largest that divides allocations within tolerance, else reports remainder.
- **Injectable RNG** so tests are reproducible; production uses CSPRNG.
- **Score is advisory** and never blocks; copy must avoid claiming anonymity.

**Interfaces touched from earlier changes:** none; additive only.

## Risks / Trade-offs

- [Score gives false comfort] -> UI wording fixed to relative language; tested for banned words.
