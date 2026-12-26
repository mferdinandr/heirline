## Why

All contracts and apps depend on one deterministic definition of keys, commitments, and signed digests. Defining it once, with golden vectors, prevents drift between Rust, TypeScript, and the contract.

## What Changes

- `packages/core`: seed generation, 24-word backup, per-shard ML-DSA-65 key derivation (owner and heir sides), heir commitment, owner hash, action digest with domain separation, signing helpers.
- Golden test vectors committed and reused by contract tests.

**Depends on:** c01
**Must not break:** workspace-verify

## Capabilities

### New Capabilities
- `core-crypto`: Seed and 24-word backup, per-shard ML-DSA-65 keys, commitments, action digests, signing

### Modified Capabilities
None. This change is additive.

## Impact

New `packages/core` (TypeScript) and shared test vectors in `testdata/vectors.json` consumed by contract tests.
