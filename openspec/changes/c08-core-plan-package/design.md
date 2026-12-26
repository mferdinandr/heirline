## Context

Source of truth 10.8, 9.7. The package hash must never be stored on-chain because it can link shards.

## Goals / Non-Goals

**Goals:**
- Each heir learns only their shards.
- Anyone with the right package can recompute commitments.

**Non-Goals:**
- Transport/storage of packages (heir-onboarding, c12).

## Decisions

- **Schema has `version: 1`;** unknown versions are rejected, never guessed.
- **KEM/AEAD:** ML-KEM-768 encapsulate to recipient key, AES-256-GCM with random nonce and AAD = version + recipient id hash.
- **Per-heir view derived, not stored:** full plan stays with the owner.

**Interfaces touched from earlier changes:** none; additive only.

## Risks / Trade-offs

- [ML-KEM library maturity] -> test against known-answer vectors.
