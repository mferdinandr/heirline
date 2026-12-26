## ADDED Requirements

### Requirement: Plan wizard
The owner app SHALL guide plan creation and show shard counts, cost, privacy score, and warnings before any transaction.

#### Scenario: Wizard blocks without confirmation (e2e-ui)
- **WHEN** the owner has not confirmed
- **THEN** no transaction is submitted

### Requirement: Funding
The app SHALL deposit via the pool and show funding progress per shard and remaining pool balance.

#### Scenario: Progress shown (e2e-ui)
- **WHEN** funding runs
- **THEN** each shard shows pending or funded and the remaining pool balance is visible

### Requirement: Dashboard and check-in
The app SHALL show next check-in due date per plan and check in all shards in one session.

#### Scenario: One-session check-in (e2e-ui)
- **WHEN** the owner clicks check-in
- **THEN** all shards update last_seen

### Requirement: Honest limitations
The app SHALL display the limitations list and SHALL label testnet, MOCK, and DEMO modes.

#### Scenario: Labels visible (e2e-ui)
- **WHEN** demo timers are enabled
- **THEN** a DEMO label is visible on every relevant screen

### Requirement: Copy lint
UI strings SHALL NOT contain banned claims.

#### Scenario: Banned words absent (unit)
- **WHEN** all UI strings are scanned
- **THEN** none matches the banned list
