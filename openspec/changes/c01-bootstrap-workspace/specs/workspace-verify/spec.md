## ADDED Requirements

### Requirement: Cumulative verification
The repository SHALL provide `make verify` that runs every registered capability check and fails if any fails.

#### Scenario: All checks pass (unit)
- **WHEN** every `verify-*` target succeeds
- **THEN** `make verify` exits 0

#### Scenario: One check fails (unit)
- **WHEN** any `verify-*` target fails
- **THEN** `make verify` exits non-zero and names the failing capability

### Requirement: Toolchain pinning
The repository SHALL pin Rust, wasm target, Stellar CLI, soroban-sdk, JS SDK, and Node versions to the hackathon-required versions and check them in `make doctor`.

#### Scenario: Wrong version detected (unit)
- **WHEN** an installed tool differs from the pinned version
- **THEN** `make doctor` reports the tool, found version, and expected version

### Requirement: Network configuration
Network passphrases, RPC URLs, and pool/token addresses SHALL be read from `config/networks.json`; secrets SHALL never be committed.

#### Scenario: Secrets excluded (unit)
- **WHEN** a file matching a secret pattern is staged
- **THEN** the pre-commit/CI secret scan fails
