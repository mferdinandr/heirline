## ADDED Requirements

### Requirement: Scenario coverage
The demo SHALL run these scenarios and report PASS/FAIL for each: fund via pool, trace stops at pool, state shows no heirs or shares, claim opened then cancelled, early finish rejected, heir without account claims, one failing heir does not block others, heir spends with ML-DSA, notary verifies.

#### Scenario: All pass (e2e)
- **WHEN** `make demo` is run on a healthy testnet
- **THEN** all nine scenarios report PASS

#### Scenario: One fails (e2e)
- **WHEN** a scenario fails
- **THEN** the suite reports which and exits non-zero

### Requirement: Evidence output
The demo SHALL append network, contract IDs, tx hashes, and dates to `docs/evidence.md` and each hash SHALL resolve on a public explorer.

#### Scenario: Evidence appended (e2e)
- **WHEN** the demo finishes
- **THEN** new rows exist and none of the earlier rows changed

### Requirement: Label honesty
Demo output SHALL label DEMO timers, MOCK adapters, and testnet-only pool.

#### Scenario: Labels present (e2e)
- **WHEN** the demo output is captured
- **THEN** it contains DEMO, and MOCK when the mock pool is used

### Requirement: Offline mode
`make demo-offline` SHALL run the suite with a local sandbox and mock pool.

#### Scenario: Offline passes (e2e)
- **WHEN** no network is available
- **THEN** the suite runs and labels MOCK
