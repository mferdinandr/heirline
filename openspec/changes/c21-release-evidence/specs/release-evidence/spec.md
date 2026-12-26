## ADDED Requirements

### Requirement: Honest README
The README SHALL include what it does, who it is for, a status table separating finished, mocked, and unfinished parts, limitations from the source of truth, and a How to run section with one command.

#### Scenario: Required sections present (unit)
- **WHEN** the README is parsed
- **THEN** all required headings exist

### Requirement: Claims audit
Public docs and UI strings SHALL NOT contain banned claims.

#### Scenario: Banned phrase found (unit)
- **WHEN** a banned phrase is added to the README
- **THEN** the audit fails and prints the line

### Requirement: Mainnet cycle
The project SHALL include one small-value mainnet ShardVault cycle (create, fund, check-in, claim, takeover or spend) without the pool, stated explicitly in the README.

#### Scenario: Hashes resolve (manual+script)
- **WHEN** evidence rows are checked
- **THEN** each mainnet tx hash resolves on a public explorer

### Requirement: Credits and license
The repo SHALL include a license and acknowledge Lattice Will's single-heir design and the Stellar Private Payments pool by Nethermind.

#### Scenario: Credits present (unit)
- **WHEN** the README is parsed
- **THEN** both acknowledgements exist
