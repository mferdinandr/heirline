## Context

Source of truth 9.7, UC10, section 15 (Price guard). Valuation never affects fund movement.

## Goals / Non-Goals

**Goals:**
- Verify commitments and balances, produce a report.
- Resist a single bad price.

**Non-Goals:**
- Any signing capability.

## Decisions

- **Median of at least 2 oracles** (Reflector, RedStone, Pyth, Chainlink as available); stale or outlier feeds excluded and reported.
- **No private key input field exists** in this area.

**Interfaces touched from earlier changes:** none; additive only.

## Risks / Trade-offs

- [Oracle unavailable on testnet] -> use available feeds, label fallback.
