## ADDED Requirements

### Requirement: Guardian commitment
The owner SHALL set guardian_commit with `set_guardians`; revealing keys later SHALL verify against it.

#### Scenario: Set by owner (contract)
- **WHEN** owner signs set_guardians
- **THEN** guardian_commit stores the commitment

#### Scenario: Non-owner rejected (contract)
- **WHEN** a non-owner calls set_guardians
- **THEN** the call fails

### Requirement: Threshold delay
`delay_claim` SHALL require valid ML-DSA signatures from at least the threshold of committed guardians while status is Claiming.

#### Scenario: Threshold met (contract)
- **WHEN** 2 of 3 guardians sign
- **THEN** delay_used increases and finish time moves later

#### Scenario: Below threshold rejected (contract)
- **WHEN** 1 of 3 signs
- **THEN** the call fails

#### Scenario: Duplicate guardian counted once (contract)
- **WHEN** one guardian signs twice
- **THEN** threshold is not met

### Requirement: Delay cap and no authority over ownership
Total delay SHALL NOT exceed MAX_DELAY and guardians SHALL NOT be able to change owner_hash, heir_commit, or cancel a claim.

#### Scenario: Cap enforced (contract)
- **WHEN** delays exceed MAX_DELAY in total
- **THEN** the call fails with DelayCapReached

#### Scenario: No ownership change (contract)
- **WHEN** any guardian action is executed
- **THEN** owner_hash and heir_commit are unchanged
