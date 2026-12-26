## ADDED Requirements

### Requirement: Every assumption has a verdict
Each of the six assumptions SHALL have a spike document containing verdict (PASS, FAIL, BLOCKED), evidence (tx hash or log), and chosen path.

#### Scenario: Complete spike doc (unit)
- **WHEN** a spike document lacks a verdict or evidence
- **THEN** `make verify-feasibility-evidence` fails naming the file

#### Scenario: All present (unit)
- **WHEN** all six documents have verdict and evidence
- **THEN** the check passes

### Requirement: ML-DSA round trip
The spike SHALL sign a message with a generated ML-DSA-65 key off-chain and verify it with the on-chain host function on testnet.

#### Scenario: Valid signature accepted (contract)
- **WHEN** a valid signature and matching context are submitted
- **THEN** the contract call succeeds

#### Scenario: Wrong context rejected (contract)
- **WHEN** the context differs by one byte
- **THEN** the call traps with a crypto error
