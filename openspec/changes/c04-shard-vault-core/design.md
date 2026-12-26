## Context

Source of truth 10.3 to 10.6 and 12. No admin, no upgrade function. Check-in cost about 0.00126 XLM per Lattice Will measurements.

## Goals / Non-Goals

**Goals:**
- Owner actions authorized only by ML-DSA-65.
- Reserve every field later changes need so c05/c06 add functions only.

**Non-Goals:**
- Claims (c05), guardians (c06).

## Decisions

- **Hash before verify:** compare `SHA-256(pk)` to `owner_hash` before calling `ml_dsa_65_verify`.
- **Nonce:** strictly increasing u64, part of digest, incremented on every authorized action.
- **`signed_at`:** must be > `last_seen` and <= ledger time; contract uses signed time, not submission time.
- **No upgrade, no admin** by construction (no such functions).
- **Frozen:** error enum values, event names (`checked_in`, `spent`, `heir_set`, `timing_set`, `owner_rotated`), storage keys.

**Interfaces touched from earlier changes:** none; additive only.

## Risks / Trade-offs

- [Storage/TTL] -> extend TTL on every authorized call; `refresh` arrives in c05.
- [Instance size] -> keys are passed per call, only hashes are stored.
