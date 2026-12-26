## Context

Source of truth 9.5, UC4, UC5.

## Goals / Non-Goals

**Goals:**
- No wallet needed to claim; relayer pays fees.
- Heir sees only their own shards.

**Non-Goals:**
- Passkey (c19).

## Decisions

- **Seed on device;** backup flow verifies the user re-entered some words.
- **Shard discovery** from package or on-chain scan.

**Interfaces touched from earlier changes:** none; additive only.

## Risks / Trade-offs

- [Heir loses seed] -> clear warnings; recovery only via 24 words.
