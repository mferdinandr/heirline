## Why

Heirs are often crypto-naive. Their app must work from an invite link, require no wallet or XLM, and make claiming and spending safe.

## What Changes

- Heir area in `apps/web`: accept invite, create and back up seed, view own shards only, open/finish claim, see grace countdown, spend or keep, name own heir.

**Depends on:** c14, c15
**Must not break:** web-owner, cli

## Capabilities

### New Capabilities
- `web-heir`: Heir web app

### Modified Capabilities
None. This change is additive.

## Impact

Additive routes in `apps/web`.
