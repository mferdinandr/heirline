## ADDED Requirements

### Requirement: Reminders
The keeper SHALL send a reminder when time until `last_seen + period` falls below a configured lead time.

#### Scenario: Reminder sent (unit)
- **WHEN** the due time is within the lead time
- **THEN** one reminder is emitted

#### Scenario: No duplicate (unit)
- **WHEN** the keeper runs again within the same window
- **THEN** no second reminder is emitted

### Requirement: Claim alert
The keeper SHALL alert the owner and guardians when a shard enters Claiming.

#### Scenario: Alert on claim (integration)
- **WHEN** a claim is opened on testnet
- **THEN** an alert is emitted for the owner and guardians

### Requirement: TTL refresh
The keeper SHALL call `refresh` on shards nearing TTL expiry and SHALL NOT call any other vault function.

#### Scenario: Refresh only (integration)
- **WHEN** a shard nears expiry
- **THEN** only `refresh` is called and ownership fields are unchanged

### Requirement: Dry run
The keeper SHALL support a dry-run mode that sends nothing.

#### Scenario: Dry run silent (unit)
- **WHEN** dry-run is enabled
- **THEN** no notification and no transaction is sent
