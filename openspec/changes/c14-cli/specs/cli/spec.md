## ADDED Requirements

### Requirement: Plan creation and cost
`plan create` SHALL compute shards, show estimated fees and privacy score, and require confirmation before any transaction.

#### Scenario: Estimate shown (unit)
- **WHEN** plan create is run with a 60/40 split
- **THEN** output lists shard counts, fee estimate, and privacy score and exits without sending when not confirmed

### Requirement: Fund via pool
`fund` SHALL deposit to the pool and withdraw to each shard on the generated schedule, reporting remaining pool balance.

#### Scenario: Shards funded (e2e)
- **WHEN** fund is run with the pool adapter
- **THEN** each shard holds a uniform amount and the remaining pool balance is printed

### Requirement: Owner lifecycle
`check-in` SHALL sign and submit check-ins for all shards of a plan with jittered signed_at values.

#### Scenario: Check-in all shards (e2e)
- **WHEN** check-in is run for a 10-shard plan
- **THEN** all shards have last_seen updated and values differ slightly

### Requirement: Heir lifecycle
`claim open`, `claim finish`, and `spend` SHALL work with any fee payer and without a relayer.

#### Scenario: Claim without relayer (e2e)
- **WHEN** the relayer is not configured
- **THEN** claim open and finish succeed with a direct fee payer

### Requirement: Safe output
The CLI SHALL never print seeds or private keys except during explicit backup display, and SHALL label MOCK and DEMO modes.

#### Scenario: No secrets in logs (unit)
- **WHEN** any command runs with verbose logging
- **THEN** output contains no seed words or private key bytes
