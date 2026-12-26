## ADDED Requirements

### Requirement: Invite creation and expiry
The owner SHALL create single-use invite tokens that expire and contain no heir identity.

#### Scenario: Expired rejected (unit)
- **WHEN** an invite past expiry is accepted
- **THEN** acceptance fails with InviteExpired

#### Scenario: Single use (unit)
- **WHEN** an invite is accepted twice
- **THEN** the second acceptance fails

### Requirement: Heir-side key creation
On acceptance the heir's device SHALL derive per-shard ML-DSA keys and return only commitments and salts-protected commitments, never keys or seed.

#### Scenario: Only commitments returned (unit)
- **WHEN** an heir accepts an invite for 6 shards
- **THEN** the response contains 6 commitments and no private material

### Requirement: Shard creation from commitments
The system SHALL create empty shards with the returned commitments through the relayer at randomized times.

#### Scenario: Shards exist with commitments (integration)
- **WHEN** an owner confirms the plan
- **THEN** each shard on testnet has heir_commit equal to the returned commitment and zero balance

### Requirement: Owner confirmation
The owner SHALL be able to see shard addresses per heir without learning heir private keys.

#### Scenario: Addresses listed (integration)
- **WHEN** creation completes
- **THEN** the owner view lists shard addresses per heir
