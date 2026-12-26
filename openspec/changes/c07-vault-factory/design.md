## Context

Source of truth 10.1. Shard creation is done by the relayer at randomized times.

## Goals / Non-Goals

**Goals:**
- Anyone can create a shard for given hashes; creation grants no power over it.

**Non-Goals:**
- Registry of owners (would leak links).

## Decisions

- **No registry of owner->shards** on-chain; only an event with the shard address.
- **WASM hash set at factory construction,** immutable.
- **Salt from caller** so addresses are not enumerable.

**Interfaces touched from earlier changes:** none; additive only.

## Risks / Trade-offs

- [Cost per shard] -> measured in c02, shown in plan cost estimate (c14).
