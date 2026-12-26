## Context

Source of truth 10.7: PRF support is unverified; fallback is 24 words as primary.

## Goals / Non-Goals

**Goals:**
- Faster unlock when supported.

**Non-Goals:**
- Replacing the phrase or enabling passkey-only recovery.

## Decisions

- **Feature-detected;** hidden when PRF is unavailable.
- **Wraps the same local key store key;** disabling it never affects the 24 words.

**Interfaces touched from earlier changes:** none; additive only.

## Risks / Trade-offs

- [Device differences] -> list tested devices in docs; mark experimental.
