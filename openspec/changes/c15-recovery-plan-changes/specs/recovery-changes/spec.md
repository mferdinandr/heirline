## ADDED Requirements

### Requirement: Change heir
The owner SHALL replace an heir commitment on a shard without moving funds.

#### Scenario: Heir replaced (e2e)
- **WHEN** heir change is run for one shard
- **THEN** heir_commit on that shard changes and the balance is unchanged

#### Scenario: Old heir cannot claim (e2e)
- **WHEN** the old heir attempts open_claim after the change
- **THEN** the call fails with NotHeir

### Requirement: Change split
The owner SHALL change the split by replacing commitments on a subset of shards.

#### Scenario: Split changed (e2e)
- **WHEN** 2 shards move from heir A to heir B
- **THEN** A has 2 fewer and B has 2 more claimable shards and no funds moved

### Requirement: Add shards
The owner SHALL add inheritance by creating and funding new shards through the same pool path.

#### Scenario: New shards funded (e2e)
- **WHEN** shards add is run
- **THEN** new shards exist with commitments and balances while earlier shards are unchanged

### Requirement: Key recovery
Owner and heir keys SHALL be fully recoverable from their 24 words.

#### Scenario: Owner recovers control (e2e)
- **WHEN** the local key store is deleted and `recover` runs with the 24 words
- **THEN** the owner can check in on every shard

#### Scenario: Heir recovers claim (e2e)
- **WHEN** the heir device is wiped and recovered
- **THEN** the heir can open a claim on their shards

### Requirement: Shard discovery
An heir without the plan package SHALL find their shards by scanning on-chain commitments with their keys.

#### Scenario: Scan finds shards (e2e)
- **WHEN** an heir runs scan
- **THEN** their shard addresses are returned and other heirs' shards are not

### Requirement: Link warning
Withdrawing directly from the pool to the owner's old wallet SHALL require explicit acknowledgement.

#### Scenario: Warning required (unit)
- **WHEN** the owner requests a direct withdrawal
- **THEN** a warning about linking is shown and the action needs acknowledgement
