## Why

Real plans change and devices get lost. These flows touch live vaults, so they are isolated from the basic lifecycle and tested against it.

## What Changes

- Change heir (`set_heir`), change split (swap commitments on some shards), add shards (repeat funding), recover owner/heir keys from 24 words, find shards by scanning on-chain commitments, warn on direct pool withdrawal to the old wallet.

**Depends on:** c14
**Must not break:** cli and everything earlier

## Capabilities

### New Capabilities
- `recovery-changes`: Plan edits and recovery flows (Flow E)

### Modified Capabilities
None. This change is additive.

## Impact

Additive CLI commands (`heir change`, `split change`, `shards add`, `recover`, `scan`); additive helpers in `core`.
