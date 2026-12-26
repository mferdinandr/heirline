## ADDED Requirements

### Requirement: Plan verification
The notary app SHALL recompute commitments from a package and compare them with on-chain shard state.

#### Scenario: All match (e2e-ui)
- **WHEN** a valid package is loaded
- **THEN** every shard shows match

#### Scenario: Mismatch flagged (e2e-ui)
- **WHEN** one commitment was changed
- **THEN** that shard is flagged

### Requirement: Read-only
The notary app SHALL NOT accept or store any key able to move funds.

#### Scenario: No key inputs (unit)
- **WHEN** the notary UI is inspected
- **THEN** no seed, private key, or signing action exists

### Requirement: Valuation
The report SHALL value balances using the median of multiple oracles, excluding stale feeds and showing exclusions.

#### Scenario: Median used (unit)
- **WHEN** three feeds return 1.0, 1.1, 5.0
- **THEN** the median 1.1 is used and the outlier is shown

#### Scenario: Stale excluded (unit)
- **WHEN** one feed is older than the freshness limit
- **THEN** it is excluded and listed

### Requirement: Report export
The app SHALL export the report with timestamp, network, shard addresses, balances, and verification result.

#### Scenario: Report exported (e2e-ui)
- **WHEN** export is clicked
- **THEN** a file with those fields is produced
