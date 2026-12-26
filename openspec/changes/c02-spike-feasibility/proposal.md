## Why

Several core assumptions are untested and decide the architecture. Learning they are false after building would be fatal with a fixed deadline.

## What Changes

- Time-boxed spikes with written results for: (1) SPP withdraw to a contract address, (2) relayer submitting SPP withdrawals, (3) cost of creating a shard, (4) ML-DSA-65 keygen in JS/Rust verified by `ml_dsa_65_verify` on testnet, (5) state archival/restore path, (6) observer linkability.
- Each spike ends with PASS/FAIL, evidence, and the fallback chosen if FAIL.

**Depends on:** c01
**Must not break:** workspace-verify

## Capabilities

### New Capabilities
- `feasibility-evidence`: Recorded evidence and decisions for the untested assumptions

### Modified Capabilities
None. This change is additive.

## Impact

New `spikes/` code (throwaway, excluded from `make verify` except the evidence check), `docs/spikes/*.md`, updates to `docs/evidence.md`.
