## ADDED Requirements

### Requirement: Deterministic key derivation
`core` SHALL derive a distinct ML-DSA-65 keypair per role and shard index from one seed, identically on every run and platform.

#### Scenario: Same seed same keys (unit)
- **WHEN** the same seed and index are derived twice
- **THEN** public keys are byte-identical

#### Scenario: Different shards differ (unit)
- **WHEN** indexes 0 and 1 are derived
- **THEN** public keys differ

#### Scenario: Role separation (unit)
- **WHEN** owner and heir keys are derived for the same index
- **THEN** keys differ

### Requirement: Recovery phrase
`core` SHALL encode the seed as a 24-word phrase and restore the same seed from it, rejecting invalid checksums.

#### Scenario: Round trip (unit)
- **WHEN** a seed is encoded and decoded
- **THEN** the seed is identical

#### Scenario: Bad checksum (unit)
- **WHEN** one word is changed
- **THEN** decoding fails with a checksum error

### Requirement: Commitments
The heir commitment SHALL equal `SHA-256(domain || heir_public_key || salt)` and the owner hash SHALL equal `SHA-256(owner_public_key)`.

#### Scenario: Commitment matches vector (unit)
- **WHEN** inputs from the golden vector are used
- **THEN** output equals the committed vector

#### Scenario: Salt changes commitment (unit)
- **WHEN** the salt changes
- **THEN** the commitment changes

### Requirement: Action digest and signing
`core` SHALL compute `SHA-256(XDR([domain, network_id, vault, nonce, action, args]))` and sign it with ML-DSA-65 and the app context string.

#### Scenario: Digest binds network and vault (unit)
- **WHEN** network id or vault address changes
- **THEN** digest changes

#### Scenario: Signature verifies (unit)
- **WHEN** a signature is verified with the same context
- **THEN** verification succeeds

#### Scenario: Context mismatch (unit)
- **WHEN** a different context is used for verification
- **THEN** verification fails
