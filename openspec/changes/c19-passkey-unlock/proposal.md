## Why

Passkeys could make daily check-ins easier, but PRF support is untested. It must be optional and must not weaken the 24-word path.

## What Changes

- Optional passkey unlock of the local key store using the WebAuthn PRF extension where supported.
- Clear experimental label; 24 words remain the primary recovery.

**Depends on:** c16, c17
**Must not break:** web-owner, web-heir

## Capabilities

### New Capabilities
- `passkey-unlock`: Optional experimental passkey unlock

### Modified Capabilities
None. This change is additive.

## Impact

Additive setting in `apps/web`; no change to key derivation.
