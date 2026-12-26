## ADDED Requirements

### Requirement: Initialization
The vault SHALL be initialized exactly once, atomically at deploy time through `__constructor(owner_hash, heir_commit, period, grace)`, and SHALL expose no function that can initialize it again.

#### Scenario: Constructor sets state (contract)
- **WHEN** the vault is deployed with the constructor arguments
- **THEN** state shows the given values and status Active

#### Scenario: Zero timing rejected (contract)
- **WHEN** the constructor is given period 0 or grace 0
- **THEN** deployment fails with InvalidConfig

### Requirement: Owner authorization
Owner actions SHALL require a valid ML-DSA-65 signature over the action digest and a public key whose SHA-256 equals owner_hash, checked before signature verification.

#### Scenario: Valid owner action (contract)
- **WHEN** check_in is called with a correct key and signature
- **THEN** last_seen updates

#### Scenario: Wrong key rejected before verify (contract)
- **WHEN** a public key with a different hash is supplied
- **THEN** the call fails with NotOwner

#### Scenario: Bad signature rejected (contract)
- **WHEN** the signature is altered
- **THEN** the call traps

### Requirement: Replay protection
Every action SHALL include the vault's current nonce in the digest and increment it, so a signature works once and only for this vault and network.

#### Scenario: Replay rejected (contract)
- **WHEN** the same signed check_in is submitted twice
- **THEN** the second call fails

#### Scenario: Cross-vault replay rejected (contract)
- **WHEN** a signature for vault A is used on vault B
- **THEN** the call fails

### Requirement: Check-in time rules
`check_in(signed_at)` SHALL require signed_at greater than last_seen and not later than ledger time.

#### Scenario: Future time rejected (contract)
- **WHEN** signed_at is in the future
- **THEN** the call fails with InvalidTime

#### Scenario: Backward time rejected (contract)
- **WHEN** signed_at is not greater than last_seen
- **THEN** the call fails

### Requirement: Spending and configuration
The owner SHALL be able to `spend`, `set_heir`, `set_timing`, and `rotate_owner`; `rotate_owner` SHALL require signatures from both old and new keys.

#### Scenario: Spend moves tokens (contract)
- **WHEN** owner spends a token amount to an address
- **THEN** balances change by that amount

#### Scenario: Rotate needs both keys (contract)
- **WHEN** only the old key signs rotate_owner
- **THEN** the call fails

#### Scenario: No admin or upgrade (contract)
- **WHEN** the contract interface is inspected
- **THEN** no function exists to upgrade code or bypass owner auth

### Requirement: Interface freeze
The contract ABI SHALL match `abi.snapshot.json`; changes to existing entries SHALL fail CI.

#### Scenario: Snapshot mismatch (unit)
- **WHEN** an existing function signature changes
- **THEN** `make verify-shard-vault-core` fails
