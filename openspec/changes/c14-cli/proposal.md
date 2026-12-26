## Why

A CLI makes the whole product usable and testable without the web app and is the guaranteed claim path if the relayer or web is down.

## What Changes

- `apps/cli` commands: `plan create`, `invite`, `fund`, `check-in`, `claim open`, `claim finish`, `spend`, `inspect`.
- Cost estimate and privacy score shown before funding; DEMO/MOCK labels.
- Works with any relayer or direct submission.

**Depends on:** c10, c11, c12
**Must not break:** everything earlier

## Capabilities

### New Capabilities
- `cli`: Terminal interface for the full owner and heir lifecycle

### Modified Capabilities
None. This change is additive.

## Impact

New `apps/cli`; no changes to libraries except additive exports.
