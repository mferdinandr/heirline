## ADDED Requirements

### Requirement: Shard splitting
Given allocations per heir, the system SHALL compute shard counts from uniform denominations so the shard count ratio matches the allocation within the denomination step.

#### Scenario: 60/40 of 50000 (unit)
- **WHEN** a 60/40 split of 50,000 with denomination 5,000
- **THEN** 6 shards for heir A and 4 for heir B

#### Scenario: Remainder reported (unit)
- **WHEN** an allocation is not divisible by the denomination
- **THEN** the remainder is reported and not silently dropped

### Requirement: Deposit suggestion
The suggested pool deposit SHALL differ from the total inheritance amount.

#### Scenario: Deposit differs (unit)
- **WHEN** a total of 50,000 is planned
- **THEN** the suggested deposit is not exactly 50,000 and covers the shard total plus fees

### Requirement: Randomized schedules
Withdrawal, creation, check-in, and claim schedules SHALL use random jitter and SHALL NOT place two actions for the same plan in the same ledger window.

#### Scenario: No same-window actions (unit)
- **WHEN** a 10-shard schedule is generated with a fixed seed
- **THEN** all actions are separated by at least the minimum gap

#### Scenario: Reproducible with seed (unit)
- **WHEN** the same seed is used twice
- **THEN** schedules are identical

### Requirement: Privacy score
The system SHALL compute an advisory score with explanation and SHALL warn when pool activity is low.

#### Scenario: Low pool warning (unit)
- **WHEN** pool depositor count is below the threshold
- **THEN** the result includes a low-privacy warning

#### Scenario: No banned wording (unit)
- **WHEN** all score messages are scanned
- **THEN** none contains 'anonymous', 'untraceable', or 'guaranteed'
