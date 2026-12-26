## Why

The private entry door is the main differentiator and the largest external dependency. Isolating it behind an adapter keeps the rest of the system testable and lets a documented fallback replace it.

## What Changes

- `packages/pool-adapter` wrapping the Stellar Private Payments SDK: deposit, create ZK proof on device, withdraw to a shard (direct or via transit address per c02 verdict), note scanning via bootnode.
- A mock adapter, clearly labelled, for tests and demos when the pool is unavailable.

**Depends on:** c02, c09
**Must not break:** core-crypto, privacy-scheduling

## Capabilities

### New Capabilities
- `pool-adapter`: Deposit, withdraw to shard, note scanning, labelled mock

### Modified Capabilities
None. This change is additive.

## Impact

New `packages/pool-adapter`; uses non-GVK pool addresses from `config/networks.json`.
