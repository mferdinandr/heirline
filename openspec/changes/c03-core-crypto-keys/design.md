## Context

Source of truth 10.3, 10.6, 10.7. Digest is SHA-256 over XDR of [domain, network_id, vault, nonce, action, args]; ML-DSA-65 with an app-specific context string.

## Goals / Non-Goals

**Goals:**
- Deterministic derivation so one seed recovers every shard key.
- Byte-exact reproducible digests.

**Non-Goals:**
- Plan package, encryption (c08), network calls.

## Decisions

- **Library chosen in c02,** wrapped behind an interface `MlDsa65` so it can be swapped without changing callers.
- **Derivation:** HKDF over seed with info = `heirline/v1/<role>/<shard_index>`; seed never leaves `core` as raw bytes except for backup encoding.
- **Domain strings frozen:** `heirline/v1/owner-action`, `heirline/v1/heir-commit`.
- **Golden vectors:** fixed seed -> pubkey hash -> commitment -> digest; changing any vector is a breaking change.

**Interfaces touched from earlier changes:** none; additive only.

## Risks / Trade-offs

- [Library immaturity] -> cross-check signatures with a second implementation in tests.
