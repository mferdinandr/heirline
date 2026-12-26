## ADDED Requirements

### Requirement: Submit signed action
The relayer SHALL accept a pre-signed vault action, simulate it, pay the fee, and submit it, returning the transaction hash.

#### Scenario: Check-in relayed (integration)
- **WHEN** a signed check_in is posted
- **THEN** the transaction succeeds on testnet and the hash is returned

#### Scenario: Heir without XLM claims (integration)
- **WHEN** an heir with a zero-balance account posts a signed open_claim
- **THEN** the claim opens and the heir pays no fee

### Requirement: No authority over funds
The relayer SHALL NOT hold user keys and SHALL NOT be able to produce an action the owner or heir did not sign.

#### Scenario: Unsigned rejected (unit)
- **WHEN** an action without a valid signature is posted
- **THEN** the relayer rejects it

#### Scenario: Tampered action fails (integration)
- **WHEN** an argument is changed after signing
- **THEN** the contract rejects the transaction

### Requirement: Signed time respected
The relayer SHALL NOT alter signed_at and a delayed submission SHALL NOT extend vault life.

#### Scenario: Delay does not extend life (contract)
- **WHEN** a check-in signed at T is submitted at T+1 day
- **THEN** last_seen equals T

### Requirement: Randomized submission
The relayer SHALL submit queued actions for the same plan with random jitter within the requested window.

#### Scenario: Jitter applied (unit)
- **WHEN** 10 actions are queued with a window
- **THEN** submission times are distinct and within the window

### Requirement: Replaceable
Clients SHALL be able to submit through any relayer or directly, and claims SHALL remain possible when the relayer is down.

#### Scenario: Relayer down fallback (e2e)
- **WHEN** the relayer is stopped
- **THEN** a claim is submitted directly with another fee payer and succeeds
