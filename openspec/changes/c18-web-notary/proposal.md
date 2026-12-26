## Why

A notary must check that a plan is real and describe its value without holding any key that can move funds.

## What Changes

- Notary area: load encrypted plan package, recompute commitments and compare on-chain, read balances, value report using median of multiple oracles.
- Read-only by construction.

**Depends on:** c08, c14
**Must not break:** plan-package, web-owner, web-heir

## Capabilities

### New Capabilities
- `web-notary`: Notary verification and valuation report

### Modified Capabilities
None. This change is additive.

## Impact

Additive routes in `apps/web`; oracle reader module with injectable sources.
