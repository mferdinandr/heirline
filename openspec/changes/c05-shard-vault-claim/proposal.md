## Why

The claim path moves control to an heir. It is the highest-risk logic and must be implemented without altering the owner flow from c04.

## What Changes

- Add `open_claim`, `finish_claim`, claim cancellation by owner action, and `refresh` (anyone, TTL only).
- Status transitions Active -> Claiming -> Inherited -> Active.
- Add invariant tests 1, 2, 3, 5.

**Depends on:** c04
**Must not break:** shard-vault-core (ABI snapshot only grows)

## Capabilities

### New Capabilities
- `shard-vault-claim`: Heir claim opening, grace period, cancellation, takeover, refresh

### Modified Capabilities
None. This change is additive.

## Impact

Additions to `contracts/shard-vault` (new functions, events), updated `abi.snapshot.json` (additive), new tests.
