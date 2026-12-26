## Why

Most owners will use a browser. The owner app must make a complex flow understandable and honest about limits.

## What Changes

- `apps/web` owner area: create plan wizard, invite heirs, fund via pool, privacy score and cost estimate, dashboard with next check-in, check-in all shards, plan edits.
- Persistent limitations panel (unaudited, testnet pool).

**Depends on:** c14, c15
**Must not break:** cli, recovery-changes

## Capabilities

### New Capabilities
- `web-owner`: Owner web app

### Modified Capabilities
None. This change is additive.

## Impact

New `apps/web` (framework per stellar-dapp skill), shared client library with CLI.
