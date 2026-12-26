## Why

Shards must be created cheaply, in bulk, with no party holding admin power. A factory with no admin and no funds keeps the trust surface minimal.

## What Changes

- Soroban `vault-factory` that deploys `shard-vault` instances (deterministic or salted addresses) and initializes them with a commitment.
- No admin, no funds, no upgrade.

**Depends on:** c04
**Must not break:** shard-vault-core, shard-vault-claim, shard-vault-guardians

## Capabilities

### New Capabilities
- `vault-factory`: Permissionless shard deployment with initialization

### Modified Capabilities
None. This change is additive.

## Impact

New `contracts/vault-factory`; stores the shard WASM hash; event `shard_created`.
