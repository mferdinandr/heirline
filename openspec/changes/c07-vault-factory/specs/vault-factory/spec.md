## ADDED Requirements

### Requirement: Deploy and initialize
`create_shard` SHALL deploy a shard-vault from the stored WASM hash and initialize it with the given owner_hash, heir_commit, period, grace.

#### Scenario: Shard created (contract)
- **WHEN** create_shard is called with valid arguments
- **THEN** a vault exists at the returned address with the given state

#### Scenario: Initialized once (contract)
- **WHEN** init is called again on the new vault
- **THEN** the call fails

### Requirement: No privileged roles
The factory SHALL have no admin, no upgrade function, and SHALL NOT hold token balances.

#### Scenario: No admin surface (contract)
- **WHEN** the factory interface is inspected
- **THEN** no admin, upgrade, or withdraw function exists

### Requirement: No owner registry
The factory SHALL NOT store any mapping from owner to shards.

#### Scenario: Only event emitted (contract)
- **WHEN** a shard is created
- **THEN** only a shard_created event with the address is emitted and no owner-keyed storage is written
