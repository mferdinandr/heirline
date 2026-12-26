## Context

Source of truth sections 13, 16, 17. Pool is testnet-only, so the mainnet cycle is explicitly without the pool.

## Goals / Non-Goals

**Goals:**
- A stranger can clone, run, and verify.
- Every claim is backed by evidence or labelled unfinished.

**Non-Goals:**
- New features.

## Decisions

- **Claims audit script** greps README/UI/docs for banned phrases.
- **README sections:** What, Who, Honest status table (done / mock / not done), Limitations, How to run (one command), Evidence, Credits.

**Interfaces touched from earlier changes:** none; additive only.

## Risks / Trade-offs

- [Mainnet fees] -> small value and documented costs.
