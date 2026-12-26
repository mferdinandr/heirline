## Context

Source of truth 9, 10.1, 12 (relayer down). CLI is the reference client other apps mirror.

## Goals / Non-Goals

**Goals:**
- Every flow runnable from a terminal with machine-readable output.
- Safe defaults and clear warnings.

**Non-Goals:**
- GUI.

## Decisions

- **Thin layer** over `core`, `pool-adapter`, relayer client; no business logic of its own.
- **`--json` output** for the e2e suite.
- **Keys at rest** encrypted with a passphrase; never printed.

**Interfaces touched from earlier changes:** none; additive only.

## Risks / Trade-offs

- [CLI diverges from web] -> web reuses the same client library.
