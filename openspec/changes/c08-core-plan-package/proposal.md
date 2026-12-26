## Why

Heirs and notaries need a private, verifiable description of the plan without anything sensitive on-chain. The package must be versioned from day one so it can evolve without breaking old plans.

## What Changes

- Plan package schema (version 1): shard addresses, salts, claim hints, per-heir view.
- Encryption with ML-KEM-768 + AES-256-GCM; per-heir packages contain only that heir's shards.
- Recompute-and-compare helper for commitments (used by notary and heir).

**Depends on:** c03
**Must not break:** core-crypto

## Capabilities

### New Capabilities
- `plan-package`: Versioned, encrypted plan package with per-heir views and commitment verification

### Modified Capabilities
None. This change is additive.

## Impact

New module in `packages/core` (`plan/`), new test vectors in `testdata/plan-vectors.json`.
