# Spike 5: does a claim work after the vault data is archived?

**Verdict: BLOCKED (not yet observed); fallback chosen**

- Measured: a fresh instance has about 7 days of TTL on testnet (ledger 6451266 -> TTL ledger 6569976 for a factory-made shard).
- Not done: letting an instance expire and restoring it. It needs the entry to lapse (7 days) and was not possible inside this session.
- Rent for keeping a vault alive is in spike 3.

**Decision (fallback from the source of truth):** the keeper (c13) is mandatory for production use. It calls `refresh` on every shard before TTL lapses. The CLI claim path (c14) first simulates, and if the simulation reports archived entries it submits `stellar contract restore` before retrying. This restore path is implemented in c14 and must be exercised on a lapsed entry before release; until then the README states "archive-then-claim not yet tested".
