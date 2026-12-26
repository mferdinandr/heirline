## Context

Source of truth 10.2. Pool is testnet-only developer preview, Groth16 (not post-quantum), RPC keeps about 7 days of events so a bootnode is needed.

## Goals / Non-Goals

**Goals:**
- Narrow interface `PoolAdapter` used by CLI and web.
- Funds leave the pool to a shard quickly.

**Non-Goals:**
- Implementing a pool or mixer.

## Decisions

- **Interface:** `deposit`, `balance`, `withdrawTo(shard, amount)`, `scan`.
- **Path chosen by c02:** direct to contract, or transit address then move to the shard; behind the same interface.
- **Mock adapter** exposes `isMock = true` and every UI/CLI output prints a MOCK label.
- **Remaining balance** always reported so the user sees funds still in the pool.

**Interfaces touched from earlier changes:** none; additive only.

## Risks / Trade-offs

- [SPP SDK/API changes] -> adapter version pinned; contract tests against testnet gated by env.
