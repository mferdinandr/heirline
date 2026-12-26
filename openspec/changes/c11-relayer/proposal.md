## Why

Heirs may have no XLM and the owner should not reveal links by paying fees from one account. A relayer pays fees and submits at randomized times, but must hold no authority over funds.

## What Changes

- `services/relayer` HTTP service: accept pre-signed ML-DSA actions, simulate, pay fees, submit with jitter, return tx hash.
- Policy: refuses actions whose signed time is invalid; cannot create signatures; rate limits.
- Fee-payer keys are separate from any user key.

**Depends on:** c05, c07
**Must not break:** shard-vault-core, shard-vault-claim, vault-factory

## Capabilities

### New Capabilities
- `relayer`: Fee-paying, jittered submission of pre-signed actions with no custody

### Modified Capabilities
None. This change is additive.

## Impact

New `services/relayer` with `/submit`, `/shard`, `/status` endpoints and a replaceable-relayer config.
