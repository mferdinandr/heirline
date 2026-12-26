## Why

Owners forget to check in and idle vaults can be archived. A keeper sends reminders and refreshes TTL, with no power over ownership.

## What Changes

- `services/keeper`: schedules reminders before the check-in interval ends, calls `refresh` on idle shards, and reports status.
- Notification channels via a pluggable interface (email stub, webhook, console).

**Depends on:** c05, c11
**Must not break:** shard-vault-claim, relayer

## Capabilities

### New Capabilities
- `keeper`: Check-in reminders and TTL refresh without authority

### Modified Capabilities
None. This change is additive.

## Impact

New `services/keeper`; uses relayer for submission.
