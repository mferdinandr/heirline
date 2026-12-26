## Why

The shard vault is the heart of the product and is hardest to change after deployment (no upgrades). The full storage layout and interface must be fixed before claim logic is added.

## What Changes

- Soroban contract `shard-vault`: full state layout (including fields used later: heir_commit, guardian_commit, claim_opened_at, delay_used), initialization, `check_in`, `spend`, `set_heir`, `set_timing`, `rotate_owner`, `state`.
- ML-DSA-65 owner authorization with hash-before-verify and nonce replay protection.
- ABI snapshot test.

**Depends on:** c03
**Must not break:** workspace-verify, core-crypto (golden vectors must verify on-chain)

## Capabilities

### New Capabilities
- `shard-vault-core`: Vault state, owner-authorized actions, nonce and time rules, ABI snapshot

### Modified Capabilities
None. This change is additive.

## Impact

New `contracts/shard-vault`, `contracts/shard-vault/abi.snapshot.json`, contract tests reading `testdata/vectors.json`.
