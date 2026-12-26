## Context

Source of truth section 20 lists six untested assumptions with prescribed fallbacks. Skill stellar-post-quantum warns there is no ML-DSA keygen in Stellar SDKs.

## Goals / Non-Goals

**Goals:**
- Decide pool path (direct to shard vs transit address).
- Pick the ML-DSA library for `core`.

**Non-Goals:**
- Production code. Spike code is not reused unless re-implemented with tests in its owning change.

## Decisions

- **Spike results are documents with tx hashes,** checked by a script that every spike file has a verdict and evidence.
- **FAIL paths are pre-decided** (transit address per shard, separate fee payer per shard, fewer default shards, mandatory keeper, 24 words primary).

**Interfaces touched from earlier changes:** none; additive only.

## Risks / Trade-offs

- [SPP testnet unavailable] -> record as blocked, implement against a mock adapter and label it mock everywhere.
