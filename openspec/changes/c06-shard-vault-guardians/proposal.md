## Why

Guardians protect against claims opened by coercion or error. They add authority, so they must be capped and unable to change ownership.

## What Changes

- Add `set_guardians` (owner) and `delay_claim` (threshold of guardian ML-DSA signatures) with a total delay cap.
- Guardian commit uses a per-shard salt.

**Depends on:** c05
**Must not break:** shard-vault-core, shard-vault-claim

## Capabilities

### New Capabilities
- `shard-vault-guardians`: Guardian commitment and capped claim delay

### Modified Capabilities
None. This change is additive.

## Impact

Additions to `contracts/shard-vault` and ABI snapshot (additive).
