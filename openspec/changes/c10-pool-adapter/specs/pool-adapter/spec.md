## ADDED Requirements

### Requirement: Deposit and balance
The adapter SHALL deposit a token amount into the non-GVK pool and report the private balance remaining.

#### Scenario: Deposit reflected (integration)
- **WHEN** the owner deposits an amount on testnet
- **THEN** the adapter reports a private balance equal to the deposit minus fees

### Requirement: Withdraw to shard
The adapter SHALL withdraw a uniform amount from the pool to a given shard and SHALL report the remaining pool balance.

#### Scenario: Shard funded (integration)
- **WHEN** a withdrawal to a shard is made
- **THEN** the shard token balance increases by the amount and remaining balance decreases

#### Scenario: Insufficient balance (unit)
- **WHEN** the amount exceeds the private balance
- **THEN** the call fails before proof generation

### Requirement: Note scanning
The adapter SHALL recover notes from a bootnode when the RPC no longer retains old events.

#### Scenario: Old notes recovered (integration)
- **WHEN** notes older than RPC retention are requested
- **THEN** they are returned from the bootnode

### Requirement: Mock labelling
When the mock adapter is used, every output SHALL be labelled MOCK and `isMock` SHALL be true.

#### Scenario: Mock label present (unit)
- **WHEN** the mock adapter performs a withdrawal
- **THEN** the result and any rendered output include the MOCK label

### Requirement: Direct withdrawal warning
The adapter SHALL refuse to withdraw to the owner's original wallet without an explicit acknowledgement that it links the shard.

#### Scenario: Unacknowledged refused (unit)
- **WHEN** withdrawal targets the owner's wallet without acknowledgement
- **THEN** the call fails with LinkWarningRequired
