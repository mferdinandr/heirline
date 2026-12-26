## Why

Privacy depends on uniform shard sizes, unequal deposits, and randomized timing. These rules must be pure, testable functions rather than UI behavior.

## What Changes

- Shard splitting by percentage into uniform denominations, with remainder handling.
- Deposit-size suggestion that does not equal the total inheritance.
- Randomized scheduling (jitter) for withdrawals, creation, check-ins, claims.
- Privacy score from pool size, spacing, and amount pattern.

**Depends on:** c03
**Must not break:** core-crypto, plan-package (if present)

## Capabilities

### New Capabilities
- `privacy-scheduling`: Shard splitting, denominations, jittered schedules, privacy score

### Modified Capabilities
None. This change is additive.

## Impact

New `packages/core/src/privacy`. Pure functions with injectable randomness for deterministic tests.
