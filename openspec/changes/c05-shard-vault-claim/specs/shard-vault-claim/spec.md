## ADDED Requirements

### Requirement: Claim opening
`open_claim` SHALL succeed only when ledger time is at least last_seen + period and the supplied key and salt match heir_commit.

#### Scenario: Too early rejected (contract)
- **WHEN** open_claim is called before the period elapsed
- **THEN** the call fails with NotYetClaimable

#### Scenario: Wrong key rejected (contract)
- **WHEN** the key or salt does not match heir_commit
- **THEN** the call fails with NotHeir

#### Scenario: Valid claim opens (contract)
- **WHEN** period elapsed and key matches
- **THEN** status becomes Claiming and claim_opened_at is set

### Requirement: Grace period and cancellation
A claim SHALL be cancelled by any valid owner action; `finish_claim` SHALL be rejected until grace has elapsed.

#### Scenario: Owner cancels (contract)
- **WHEN** the owner checks in during Claiming
- **THEN** status returns to Active and claim_opened_at is cleared

#### Scenario: Finish too early rejected (contract)
- **WHEN** finish_claim is called before grace elapsed
- **THEN** the call fails with GraceNotOver

### Requirement: Takeover
`finish_claim` SHALL transfer control to the heir's ML-DSA key without moving funds, and only the heir who opened the claim SHALL be able to finish it.

#### Scenario: Takeover succeeds (contract)
- **WHEN** grace elapsed and the opening heir signs finish_claim
- **THEN** owner_hash equals the hash of the heir key and balances are unchanged

#### Scenario: Other signer rejected (contract)
- **WHEN** a different key signs finish_claim
- **THEN** the call fails

#### Scenario: Old owner locked out (contract)
- **WHEN** the former owner key calls spend after takeover
- **THEN** the call fails with NotOwner

### Requirement: Refresh safety
`refresh` SHALL be callable by anyone and SHALL NOT modify ownership, claim state, or timing fields.

#### Scenario: Refresh changes only TTL (contract)
- **WHEN** refresh is called by a stranger
- **THEN** all state fields except TTL are unchanged

### Requirement: Invariants
The test suite SHALL include property tests for invariants 1, 2, 3, and 5 from AGENTS.md.

#### Scenario: No early finish (contract)
- **WHEN** random call sequences are run
- **THEN** no sequence finishes a claim before period and grace elapsed

#### Scenario: Owner action always cancels (contract)
- **WHEN** random sequences with a valid owner action during Claiming
- **THEN** status is Active afterwards
