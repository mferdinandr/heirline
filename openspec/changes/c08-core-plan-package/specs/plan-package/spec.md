## ADDED Requirements

### Requirement: Versioned schema
A plan package SHALL contain a version field and SHALL be rejected if the version is unknown.

#### Scenario: Unknown version rejected (unit)
- **WHEN** a package with version 99 is parsed
- **THEN** parsing fails with UnsupportedVersion

### Requirement: Per-heir view
The system SHALL derive a package for each heir containing only that heir's shard addresses, salts, and claim hints.

#### Scenario: Heir sees only own shards (unit)
- **WHEN** a plan with two heirs is split
- **THEN** heir A's package contains none of heir B's shards or counts

#### Scenario: No percentages (unit)
- **WHEN** any package is serialized
- **THEN** it contains no share percentage or total amount field

### Requirement: Encryption
Packages SHALL be encrypted to the recipient with ML-KEM-768 and AES-256-GCM, and tampering SHALL be detected.

#### Scenario: Round trip (unit)
- **WHEN** a package is encrypted and decrypted by the recipient
- **THEN** contents are identical

#### Scenario: Wrong recipient (unit)
- **WHEN** another key tries to decrypt
- **THEN** decryption fails

#### Scenario: Tamper detected (unit)
- **WHEN** one ciphertext byte is flipped
- **THEN** decryption fails authentication

### Requirement: Commitment verification
A verifier SHALL recompute heir commitments from a package and compare them with on-chain shard state.

#### Scenario: Match (unit)
- **WHEN** package commitments equal the given on-chain commitments
- **THEN** verification returns match for each shard

#### Scenario: Mismatch (unit)
- **WHEN** one commitment differs
- **THEN** verification reports the exact shard that differs
