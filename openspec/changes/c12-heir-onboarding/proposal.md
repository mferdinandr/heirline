## Why

Flow A ends with shards created from heir-supplied commitments. Heirs, who may be crypto-naive, must be able to join with a link and without ever sharing keys.

## What Changes

- Invite link generation and acceptance: heir creates seed on their device, derives keys per shard, returns only commitments.
- Relayer creates empty shards with those commitments at randomized times.
- Owner receives confirmation and shard addresses.

**Depends on:** c07, c08, c11
**Must not break:** core-crypto, plan-package, vault-factory, relayer

## Capabilities

### New Capabilities
- `heir-onboarding`: Invite links, heir-side key creation, commitment return, shard creation

### Modified Capabilities
None. This change is additive.

## Impact

New `packages/core/src/invite`, relayer endpoints `/invite/*`, additions to docs.
