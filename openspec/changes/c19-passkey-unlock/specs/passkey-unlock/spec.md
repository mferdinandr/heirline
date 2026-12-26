## ADDED Requirements

### Requirement: Feature detection
Passkey unlock SHALL be offered only when PRF is available and SHALL be labelled experimental.

#### Scenario: Hidden when unsupported (e2e-ui)
- **WHEN** PRF is unavailable
- **THEN** no passkey option is shown

### Requirement: Unlock
When enabled, a passkey SHALL unlock the local key store without weakening the passphrase and 24-word paths.

#### Scenario: Unlock works (e2e-ui)
- **WHEN** a passkey is registered and used
- **THEN** the key store unlocks

#### Scenario: Fallback intact (e2e-ui)
- **WHEN** passkey is disabled
- **THEN** the passphrase and 24 words still unlock and recover
