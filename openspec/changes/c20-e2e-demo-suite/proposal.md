## Why

Working product is worth the most and wins ties. One command must reproduce every demo scenario on testnet with verifiable evidence.

## What Changes

- `make demo` runs the 9 scenarios end to end with labelled short timers and writes contract IDs and tx hashes to `docs/evidence.md`.
- `make demo-offline` runs the same suite against a local sandbox and the labelled mock pool.

**Depends on:** c06, c13, c15, c16, c17, c18
**Must not break:** all earlier capabilities

## Capabilities

### New Capabilities
- `e2e-demo`: One-command demo of all nine scenarios with evidence output

### Modified Capabilities
None. This change is additive.

## Impact

New `scripts/demo/` and `e2e/`; additive Makefile targets.
