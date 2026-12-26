## Context

Source of truth 9.6, UC7, UC8, UC9.

## Goals / Non-Goals

**Goals:**
- Every change is a signed vault action; no funds move for heir or split changes.
- Lost devices recover from 24 words.

**Non-Goals:**
- New contract functions (none needed).

## Decisions

- **Reuse c04 `set_heir` and c07/c10 flows;** no contract changes.
- **Scan:** iterate factory `shard_created` events and match commitments computed from candidate keys.
- **Warnings are blocking prompts** (explicit acknowledgement).

**Interfaces touched from earlier changes:** none; additive only.

## Risks / Trade-offs

- [Event retention] -> bootnode/archive source documented; scan range configurable.
