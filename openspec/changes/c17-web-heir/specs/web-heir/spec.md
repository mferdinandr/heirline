## ADDED Requirements

### Requirement: Invite acceptance
An heir SHALL be able to accept an invite, create a seed, and back it up without a wallet or XLM.

#### Scenario: Accept with no wallet (e2e-ui)
- **WHEN** an heir opens an invite link
- **THEN** keys are created, backup is verified, and commitments are returned

### Requirement: Own shards only
The app SHALL show only the heir's shards and SHALL NOT show other heirs' shards or total amounts.

#### Scenario: Isolation (e2e-ui)
- **WHEN** heir A opens the app
- **THEN** only heir A's shards are listed

### Requirement: Claim
The app SHALL let the heir open a claim when eligible, show the grace countdown, and finish the claim after grace.

#### Scenario: Full claim (e2e-ui)
- **WHEN** period elapsed and grace elapsed on demo timers
- **THEN** the heir opens and finishes and then controls the shard

### Requirement: Use or keep
After takeover the heir SHALL be able to spend with ML-DSA or keep funds and set their own heir.

#### Scenario: Spend after takeover (e2e-ui)
- **WHEN** the heir spends to an address
- **THEN** the balance moves and the former owner cannot

### Requirement: Copy lint
Heir UI strings SHALL NOT contain banned claims.

#### Scenario: Banned words absent (unit)
- **WHEN** UI strings are scanned
- **THEN** none matches
